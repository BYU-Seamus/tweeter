// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, Dto, Status, User } from "tweeter-shared";
import { anything, capture, deepEqual, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { DAOFactory } from "../src/dao/DAOFactory";
import { StoryDAO } from "../src/dao/StoryDAO";
import { FeedDAO } from "../src/dao/FeedDAO";
import { FollowDAO } from "../src/dao/FollowDAO";
import { UserDAO } from "../src/dao/UserDAO";
import { PostingRecord, StoredStatus } from "../src/dao/Records";
import { ConflictError, StorageError } from "../src/dao/Errors";
import { AuthorizationService } from "../src/service/AuthorizationService";
import { StatusService } from "../src/service/StatusService";
import { UnauthorizedError } from "../src/service/ServiceError";

const token = new AuthToken("bearer", -100);
const author = new User("Client", "Forgery", "@author", "untrusted-photo");
const profile = { alias: author.alias, firstName: "Stored", lastName: "Author", imageUrl: "stored-photo" };
const requestId = "posting-request-0001";
const incoming = new Status("Hello\nhttps://byu.edu", author, 0);
const stored: StoredStatus = { id: "0000000000001000#server-id", author: profile, timestamp: 1000, post: incoming.post };

describe("persistent StatusService", () => {
  let factory: DAOFactory, stories: StoryDAO, feeds: FeedDAO, follows: FollowDAO, users: UserDAO;
  let authorization: AuthorizationService, service: StatusService, now: number;
  beforeEach(() => {
    now = 1000;
    factory = mock<DAOFactory>(); stories = mock<StoryDAO>(); feeds = mock<FeedDAO>(); follows = mock<FollowDAO>(); users = mock<UserDAO>(); authorization = mock<AuthorizationService>();
    when(factory.stories()).thenReturn(instance(stories)); when(factory.feeds()).thenReturn(instance(feeds));
    when(factory.follows()).thenReturn(instance(follows)); when(factory.users()).thenReturn(instance(users));
    when(authorization.authorize(anything())).thenResolve(author.alias);
    when(users.get(author.alias)).thenResolve({ profile, passwordHash: "secret", followerCount: 0, followeeCount: 0 });
    when(stories.getPost(anything(), anything())).thenResolve(null);
    when(stories.beginPost(anything(), anything(), anything())).thenCall(async posting => {
      when(stories.getPost(author.alias, requestId)).thenResolve(posting);
    });
    when(stories.page(anything(), anything())).thenResolve({ items: [stored], cursor: null });
    when(feeds.page(anything(), anything())).thenResolve({ items: [stored], cursor: null });
    when(follows.followers(anything(), anything())).thenResolve({ items: [], cursor: null });
    when(stories.advancePost(anything(), anything(), anything(), anything())).thenCall(async (_alias, _id, _expected, next) => next);
    service = new StatusService(instance(factory), instance(authorization), () => now, () => "server-id");
  });

  it("uses server time/profile/identity and atomically creates an empty-audience story", async () => {
    await service.postStatus(token, incoming, requestId);
    expect(capture(stories.beginPost).last()).toEqual([{ requestId, status: stored, recipients: [], delivered: 0 }, 0, 0]);
    verify(feeds.deliver(anything(), anything())).never();
    verify(stories.put(anything())).never();
    verify(authorization.authorize(deepEqual(token))).once();
  });

  it("processes all follower pages and delivers 52 recipients in bounded chunks with checkpoints", async () => {
    const aliases = Array.from({ length: 52 }, (_, i) => `@f${String(i).padStart(2, "0")}`);
    const edges = aliases.map(followerAlias => ({ followerAlias, followeeAlias: author.alias, createdAt: 900 }));
    when(users.get(author.alias)).thenResolve({ profile, passwordHash: "secret", followerCount: 52, followeeCount: 0, relationshipVersion: 7 });
    when(follows.followers(author.alias, anything())).thenResolve({ items: edges.slice(0, 30), cursor: "next-page" }).thenResolve({ items: edges.slice(30), cursor: null });
    for (const edge of edges) when(follows.get(edge.followerAlias, author.alias)).thenResolve(edge);
    await service.postStatus(token, incoming, requestId);
    const snapshot = capture(stories.beginPost).last();
    expect(snapshot).toEqual([{ requestId, status: stored, recipients: aliases, delivered: 0 }, 7, 52]);
    const batches = [0, 1, 2].map(i => capture(feeds.deliver).byCallIndex(i));
    expect(batches.map(batch => batch[0].length)).toEqual([25, 25, 2]);
    expect(batches.flatMap(batch => batch[0])).toEqual(aliases);
    expect(batches.every(batch => batch[1].id === stored.id)).toBe(true);
    verify(follows.followers(author.alias, deepEqual({ limit: 100, cursor: "next-page" }))).once();
    verify(stories.advancePost(author.alias, requestId, 0, 25)).once();
    verify(stories.advancePost(author.alias, requestId, 25, 50)).once();
    verify(stories.advancePost(author.alias, requestId, 50, 52)).once();
  });

  it("does not commit an audience when a newly followed edge has not reached the inverse index", async () => {
    when(users.get(author.alias)).thenResolve({ profile, passwordHash: "secret", followerCount: 1, followeeCount: 0 });
    await expect(service.postStatus(token, incoming, requestId)).rejects.toMatchObject({ statusCode: 503 });
    verify(stories.beginPost(anything(), anything(), anything())).never();
    verify(feeds.deliver(anything(), anything())).never();
  });

  it("excludes stale removed edges while confirming every actual follower", async () => {
    const edge = { followerAlias: "@follower", followeeAlias: author.alias, createdAt: 1 };
    when(users.get(author.alias)).thenResolve({ profile, passwordHash: "secret", followerCount: 1, followeeCount: 0, relationshipVersion: 3 });
    when(follows.followers(anything(), anything())).thenResolve({ items: [edge, { ...edge, followerAlias: "@removed" }], cursor: null });
    when(follows.get("@follower", author.alias)).thenResolve(edge);
    when(follows.get("@removed", author.alias)).thenResolve(null);
    await service.postStatus(token, incoming, requestId);
    expect(capture(stories.beginPost).last()[0].recipients).toEqual(["@follower"]);
    verify(feeds.deliver(deepEqual(["@follower"]), deepEqual(stored))).once();
  });

  it("does not deliver if the transactional audience-version check rejects a concurrent change", async () => {
    when(stories.beginPost(anything(), anything(), anything())).thenReject(new ConflictError());
    await expect(service.postStatus(token, incoming, requestId)).rejects.toMatchObject({ statusCode: 409 });
    verify(feeds.deliver(anything(), anything())).never();
  });

  it("resumes the winner's immutable intent when two requests race to create it", async () => {
    const job: PostingRecord = { requestId, status: stored, recipients: ["@existing"], delivered: 0 };
    when(stories.getPost(author.alias, requestId)).thenResolve(null).thenResolve(job);
    when(stories.beginPost(anything(), anything(), anything())).thenReject(new ConflictError());
    await service.postStatus(token, incoming, requestId);
    verify(feeds.deliver(deepEqual(["@existing"]), deepEqual(stored))).once();
  });

  it("resumes after partial delivery with the same identity and saved audience despite follow changes", async () => {
    const aliases = Array.from({ length: 30 }, (_, i) => `@${i}`);
    const job: PostingRecord = { requestId, status: stored, recipients: aliases, delivered: 0 };
    when(stories.getPost(author.alias, requestId)).thenResolve(job);
    when(feeds.deliver(anything(), anything())).thenResolve().thenReject(new StorageError());
    when(stories.advancePost(author.alias, requestId, 0, 25)).thenCall(async () => { job.delivered = 25; return 25; });
    await expect(service.postStatus(token, incoming, requestId)).rejects.toMatchObject({ statusCode: 503 });
    expect(job.delivered).toBe(25);
    // The author acquired new followers and lost old ones. Retries use only the journal.
    when(feeds.deliver(anything(), anything())).thenResolve();
    await service.postStatus(token, new Status(incoming.post, author, 999999), requestId);
    expect(capture(feeds.deliver).last()).toEqual([aliases.slice(25), stored]);
    verify(follows.followers(anything(), anything())).never();
    verify(users.get(anything())).never();
    verify(stories.beginPost(anything(), anything(), anything())).never();
  });

  it("redelivers a batch safely if its write succeeded but checkpoint acknowledgement was lost", async () => {
    const job: PostingRecord = { requestId, status: stored, recipients: ["@follower"], delivered: 0 };
    when(stories.getPost(anything(), anything())).thenResolve(job);
    when(stories.advancePost(anything(), anything(), anything(), anything())).thenReject(new StorageError());
    await expect(service.postStatus(token, incoming, requestId)).rejects.toMatchObject({ statusCode: 503 });
    when(stories.advancePost(anything(), anything(), anything(), anything())).thenResolve(1);
    await service.postStatus(token, incoming, requestId);
    expect(capture(feeds.deliver).first()).toEqual(capture(feeds.deliver).last());
  });

  it("returns success on a completed-intent retry without writing another story/feed row", async () => {
    when(stories.getPost(anything(), anything())).thenResolve({ requestId, status: stored, recipients: ["@follower"], delivered: 1 });
    await service.postStatus(token, incoming, requestId);
    verify(feeds.deliver(anything(), anything())).never(); verify(stories.beginPost(anything(), anything(), anything())).never();
  });

  it("rejects reusing an intent with changed content", async () => {
    when(stories.getPost(anything(), anything())).thenResolve({ requestId, status: { ...stored, post: "Different" }, recipients: [], delivered: 0 });
    await expect(service.postStatus(token, incoming, requestId)).rejects.toMatchObject({ statusCode: 409 });
  });

  it("keeps a pending intent when the synchronous time budget runs out", async () => {
    when(stories.getPost(anything(), anything())).thenCall(async () => { now = 21_000; return { requestId, status: stored, recipients: ["@follower"], delivered: 0 }; });
    await expect(service.postStatus(token, incoming, requestId)).rejects.toMatchObject({ statusCode: 503 });
    verify(feeds.deliver(anything(), anything())).never();
  });

  it("rejects oversized synchronous audiences before creating a story", async () => {
    when(users.get(author.alias)).thenResolve({ profile, passwordHash: "secret", followerCount: 1001, followeeCount: 0 });
    await expect(service.postStatus(token, incoming, requestId)).rejects.toMatchObject({ statusCode: 503 });
    verify(stories.beginPost(anything(), anything(), anything())).never();
  });

  it.each(["bad", "", "!".repeat(20)])("rejects invalid intent identity %s", async id => {
    await expect(service.postStatus(token, incoming, id)).rejects.toMatchObject({ statusCode: 400 });
    verify(stories.getPost(anything(), anything())).never();
  });

  it.each([" ", "é".repeat(5001)])("rejects blank/oversized posts", async text => {
    await expect(service.postStatus(token, new Status(text, author, 0), requestId)).rejects.toMatchObject({ statusCode: 400 });
  });

  it("rejects missing authors", async () => {
    when(users.get(author.alias)).thenResolve(null);
    await expect(service.postStatus(token, incoming, requestId)).rejects.toMatchObject({ statusCode: 404 });
  });

  it("rejects author spoofing before any storage read", async () => {
    await expect(service.postStatus(token, new Status("Fake", new User("Fake", "User", "@other", "fake"), 0), requestId)).rejects.toMatchObject({ statusCode: 403 });
    verify(stories.getPost(anything(), anything())).never();
  });

  it.each(["loadMoreFeedItems", "loadMoreStoryItems"] as const)("%s returns persisted profiles, identities and continuation flags", async method => {
    const [items, more] = await service[method](token, author.alias, 10, null);
    expect(items[0]).toBeInstanceOf(Status);
    expect(Dto.status(items[0])).toEqual({ post: stored.post, user: profile, timestamp: 1000, id: stored.id });
    expect(more).toBe(false);
    const last = new Status("cursor", author, 1000, stored.id);
    await service[method](token, author.alias, 10, last);
    if (method === "loadMoreFeedItems") verify(feeds.page(author.alias, deepEqual({ limit: 10, afterId: stored.id }))).once();
    else verify(stories.page(author.alias, deepEqual({ limit: 10, afterId: stored.id }))).once();
  });

  it("does not construct a feed from followed authors' stories", async () => {
    await service.loadMoreFeedItems(token, author.alias, 10, null);
    verify(stories.page(anything(), anything())).never(); verify(follows.followees(anything(), anything())).never();
  });

  it("protects private feeds while allowing another author's public story", async () => {
    await expect(service.loadMoreFeedItems(token, "@other", 10, null)).rejects.toMatchObject({ statusCode: 403 });
    await expect(service.loadMoreStoryItems(token, "@other", 10, null)).resolves.toBeDefined();
  });

  it.each([0, -1, 101, 1.5])("rejects invalid timeline page size %s", async limit => {
    await expect(service.loadMoreFeedItems(token, author.alias, limit, null)).rejects.toMatchObject({ statusCode: 400 });
    verify(feeds.page(anything(), anything())).never();
  });

  it("rejects ambiguous legacy last items without identity instead of skipping equal-time posts", async () => {
    await expect(service.loadMoreStoryItems(token, author.alias, 5, incoming)).rejects.toMatchObject({ statusCode: 400 });
  });

  it("returns empty terminal pages", async () => {
    when(feeds.page(anything(), anything())).thenResolve({ items: [], cursor: null });
    expect(await service.loadMoreFeedItems(token, author.alias, 5, null)).toEqual([[], false]);
  });

  it.each(["post", "story", "feed"])("rejects unauthorized %s before storage", async operation => {
    when(authorization.authorize(anything())).thenReject(new UnauthorizedError());
    const work = operation === "post" ? service.postStatus(token, incoming, requestId) : operation === "story"
      ? service.loadMoreStoryItems(token, "@other", 5, null) : service.loadMoreFeedItems(token, author.alias, 5, null);
    await expect(work).rejects.toMatchObject({ statusCode: 401 });
    verify(stories.getPost(anything(), anything())).never(); verify(stories.page(anything(), anything())).never(); verify(feeds.page(anything(), anything())).never();
  });
});
