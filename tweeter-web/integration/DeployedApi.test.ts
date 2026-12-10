// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, Dto, Status, User } from "tweeter-shared";
import { randomUUID } from "node:crypto";
import { StatusService } from "../src/model.service/StatusService";
import { Account, aliasFor, auth, eventually, facade, http, password, post, register, selected, timeline } from "./LiveFixture";

let writer: Account, reader: Account, stranger: Account;
const prefix = `persistent-${randomUUID()}`;
beforeAll(async () => {
  writer = await register("writer"); reader = await register("reader"); stranger = await register("stranger");
}, 120_000);

describe("persistent account lifecycle through the actual facade (no mocks)", () => {
  it("registers real profiles, unpredictable tokens, and empty counts/timelines", async () => {
    expect(writer.user).toBeInstanceOf(User); expect(writer.user.alias).toBe(aliasFor("writer"));
    expect(writer.user.name).toBe("Integration writer"); expect(writer.token).toBeInstanceOf(AuthToken);
    expect(writer.token.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await facade.getFollowerCount(selected(writer, writer.user))).toBe(0);
    expect(await facade.getFolloweeCount(selected(writer, writer.user))).toBe(0);
    expect(await timeline(writer, "story")).toEqual([]); expect(await timeline(writer, "feed")).toEqual([]);
  });
  it("serves the uploaded image publicly with its declared MIME type", async () => {
    const response = await fetch(writer.user.imageUrl);
    expect(response.status).toBe(200); expect(response.headers.get("content-type")).toContain("image/png");
    expect([...new Uint8Array(await response.arrayBuffer()).slice(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  });
  it("validates real credentials and never exposes password hashes or digests", async () => {
    const [user, token] = await facade.login({ alias: writer.user.alias, password });
    expect(user.equals(writer.user)).toBe(true); expect(token.token).not.toBe(writer.token.token);
    const response = await http("/user/get", { ...auth(writer), alias: writer.user.alias });
    expect(Object.keys(response.body.user).sort()).toEqual(["alias", "firstName", "imageUrl", "lastName"]);
    expect(JSON.stringify(response.body)).not.toMatch(/passwordHash|tokenDigest/);
    await facade.logout({ authToken: Dto.token(token) });
  });
  it("rejects wrong passwords, missing accounts and duplicate aliases", async () => {
    await expect(facade.login({ alias: writer.user.alias, password: "incorrect" })).rejects.toMatchObject({ statusCode: 401 });
    await expect(facade.login({ alias: aliasFor("missing"), password })).rejects.toMatchObject({ statusCode: 401 });
    const response = await http("/user/register", { alias: writer.user.alias, password, firstName: "Duplicate", lastName: "User",
      imageStringBase64: "iVBORw0KGgo=", imageFileExtension: "png" });
    expect(response.status).toBe(409);
    expect((await facade.getUser({ ...auth(writer), alias: writer.user.alias }))?.name).toBe("Integration writer");
  });
  it("returns null for missing profiles and ignores forged client token timestamps", async () => {
    expect(await facade.getUser({ ...auth(writer), alias: aliasFor("missing") })).toBeNull();
    const response = await http("/user/get", { authToken: { token: writer.token.token, timestamp: -999999999 }, alias: writer.user.alias });
    expect(response.status).toBe(200);
  });
});

describe("persistent relationships and precomputed feeds", () => {
  it("does not backfill a pre-follow post", async () => {
    await post(writer, `${prefix} before-follow`);
    expect(await facade.follow(selected(reader, writer.user))).toEqual([1, 0]);
    expect(await facade.getFollowerCount(selected(reader, writer.user))).toBe(1);
    expect(await facade.getFolloweeCount(selected(reader, reader.user))).toBe(1);
    expect(await facade.getIsFollowerStatus({ ...selected(reader, reader.user), selectedUser: Dto.user(writer.user) })).toBe(true);
    expect(await timeline(reader, "feed")).toEqual([]);
  });
  it("rejects duplicate/self/missing changes without corrupting counters", async () => {
    await expect(facade.follow(selected(reader, writer.user))).rejects.toMatchObject({ statusCode: 409 });
    await expect(facade.follow(selected(reader, reader.user))).rejects.toMatchObject({ statusCode: 400 });
    await expect(facade.follow(selected(reader, new User("Missing", "User", aliasFor("missing"), "image")))).rejects.toMatchObject({ statusCode: 404 });
    expect(await facade.getFollowerCount(selected(reader, writer.user))).toBe(1);
    expect(await facade.getFolloweeCount(selected(reader, reader.user))).toBe(1);
  });
  it("loads both list directions and waits for inverse-index propagation", async () => {
    await facade.follow(selected(stranger, writer.user));
    const [followers] = await eventually(() => facade.loadMoreFollowers({ ...auth(writer), userAlias: writer.user.alias, pageSize: 5, lastUser: null }),
      ([items]) => items.length === 2);
    expect(followers.map(user => user.alias)).toEqual([reader.user.alias, stranger.user.alias].sort());
    expect((await facade.loadMoreFollowees({ ...auth(reader), userAlias: reader.user.alias, pageSize: 5, lastUser: null }))[0].map(user => user.alias)).toEqual([writer.user.alias]);
  });
  it("stores more than ten posts, pages exact IDs and makes retries duplicate-free", async () => {
    const retryId = randomUUID();
    for (let i = 0; i < 12; i++) await post(writer, `${prefix} item-${i}\nhttps://byu.edu`, i === 11 ? retryId : randomUUID());
    await post(writer, `${prefix} item-11\nhttps://byu.edu`, retryId);
    const story = await timeline(reader, "story", writer.user.alias);
    const expectedIds = story.slice(0, 12).map(item => item.id);
    const feeds = await eventually(() => Promise.all([timeline(reader, "feed"), timeline(stranger, "feed")]),
      values => values.every(items => items.length === 12 && items.every((item, index) => item.id === expectedIds[index])));
    const feed = feeds[0];
    expect(story).toHaveLength(13);
    for (const items of feeds) {
      expect(items).toHaveLength(12);
      expect(items.map(item => Dto.status(item))).toEqual(story.slice(0, 12).map(item => Dto.status(item)));
    }
    expect(new Set(story.map(item => item.id)).size).toBe(13);
    expect(feed.map(item => item.id)).toEqual(story.slice(0, 12).map(item => item.id));
    expect(story.map(item => item.id)).toEqual(story.map(item => item.id).sort().reverse());
    for (const item of story) {
      expect(item).toBeInstanceOf(Status); expect(item.user).toBeInstanceOf(User);
      expect(item.user.alias).toBe(writer.user.alias); expect(item.timestamp).toBeGreaterThan(0);
      expect(item.id).toMatch(/^\d{16}#[A-Za-z0-9_-]+$/); expect(item.formattedDate).toBeTruthy();
    }
    expect(feed[0].segments.some(segment => segment.text.includes("https://byu.edu"))).toBe(true);
    const [domainStory] = await new StatusService(facade).loadMoreStoryItems(reader.token, writer.user.alias, 5, null);
    expect(domainStory[0].equals(story[0])).toBe(true);
    expect(await facade.loadMoreFeedItems({ ...auth(reader), userAlias: reader.user.alias, pageSize: 5, lastItem: Dto.status(feed[feed.length - 1]) })).toEqual([[], false]);
  }, 300_000);
  it("rejects another account's feed and forged author/relationship identities", async () => {
    await expect(facade.loadMoreFeedItems({ ...auth(stranger), userAlias: reader.user.alias, pageSize: 5, lastItem: null })).rejects.toMatchObject({ statusCode: 403 });
    await expect(facade.postStatus({ ...auth(stranger), newStatus: { post: "forged", user: Dto.user(writer.user), timestamp: 0 }, requestId: randomUUID() })).rejects.toMatchObject({ statusCode: 403 });
    await expect(facade.getIsFollowerStatus({ ...selected(stranger, reader.user), selectedUser: Dto.user(writer.user) })).rejects.toMatchObject({ statusCode: 403 });
  });
  it("keeps delivered posts after unfollow and excludes later posts", async () => {
    const before = (await timeline(reader, "feed")).map(item => item.id);
    expect(await facade.unfollow(selected(reader, writer.user))).toEqual([1, 0]);
    await expect(facade.unfollow(selected(reader, writer.user))).rejects.toMatchObject({ statusCode: 409 });
    expect(await facade.getFolloweeCount(selected(reader, reader.user))).toBe(0);
    await post(writer, `${prefix} after-unfollow`);
    const [latest] = await timeline(writer, "story");
    // Wait for a still-following recipient to witness delivery before checking exclusion.
    await eventually(() => timeline(stranger, "feed"), items => items.some(item => item.id === latest.id));
    expect((await timeline(reader, "feed")).map(item => item.id)).toEqual(before);
    expect(await facade.getIsFollowerStatus({ ...selected(reader, reader.user), selectedUser: Dto.user(writer.user) })).toBe(false);
  }, 180_000);
  it("revokes logout tokens and preserves data on a fresh login", async () => {
    await facade.logout(auth(writer));
    await expect(facade.getUser({ ...auth(writer), alias: writer.user.alias })).rejects.toMatchObject({ statusCode: 401 });
    const [user, token] = await facade.login({ alias: writer.user.alias, password }); writer = { user, token };
    expect(await timeline(writer, "story")).toHaveLength(14);
    await Promise.all([facade.logout(auth(writer)), facade.logout(auth(reader)), facade.logout(auth(stranger))]);
  });
});
