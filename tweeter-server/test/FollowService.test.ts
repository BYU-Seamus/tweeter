// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, Dto, User } from "tweeter-shared";
import { anything, capture, deepEqual, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { DAOFactory } from "../src/dao/DAOFactory";
import { FollowDAO } from "../src/dao/FollowDAO";
import { UserDAO } from "../src/dao/UserDAO";
import { ConflictError, StorageError } from "../src/dao/Errors";
import { FollowRecord, UserRecord } from "../src/dao/Records";
import { AuthorizationService } from "../src/service/AuthorizationService";
import { FollowService } from "../src/service/FollowService";
import { UnauthorizedError } from "../src/service/ServiceError";

const token = new AuthToken("bearer", 0);
const actor = new User("Real", "Actor", "@actor", "actor-photo");
const target = new User("Forged", "Profile", "@target", "untrusted-client-photo");
const stored = (alias: string, followerCount = 0, followeeCount = 0): UserRecord => ({
  profile: { alias, firstName: "Stored", lastName: "Profile", imageUrl: "stored-photo" },
  passwordHash: "server-only-hash", followerCount, followeeCount
});

describe("persistent FollowService", () => {
  let users: UserDAO, follows: FollowDAO, authorization: AuthorizationService, service: FollowService;
  beforeEach(() => {
    const factory = mock<DAOFactory>(); users = mock<UserDAO>(); follows = mock<FollowDAO>(); authorization = mock<AuthorizationService>();
    when(factory.users()).thenReturn(instance(users)); when(factory.follows()).thenReturn(instance(follows));
    when(authorization.authorize(anything())).thenResolve(actor.alias);
    when(users.get(actor.alias)).thenResolve(stored(actor.alias, 11, 4));
    when(users.get(target.alias)).thenResolve(stored(target.alias, 7, 3));
    service = new FollowService(instance(factory), instance(authorization), () => 12345);
  });

  it.each(["follow", "unfollow"] as const)("%s uses the session actor and returns fresh target counts in follower/followee order", async method => {
    when(users.get(target.alias)).thenResolve(stored(target.alias, 7, 3)).thenResolve(stored(target.alias, method === "follow" ? 8 : 6, 3));
    expect(await service[method](token, target)).toEqual([method === "follow" ? 8 : 6, 3]);
    if (method === "follow") verify(follows.follow(deepEqual({ followerAlias: actor.alias, followeeAlias: target.alias, createdAt: 12345 }))).once();
    else verify(follows.unfollow(actor.alias, target.alias)).once();
    verify(authorization.authorize(deepEqual(token))).once();
    verify(users.create(anything())).never();
  });

  it.each(["follow", "unfollow"] as const)("%s rejects self-relationships before storage writes", async method => {
    await expect(service[method](token, actor)).rejects.toMatchObject({ statusCode: 400 });
    verify(users.get(anything())).never();
    verify(follows.follow(anything())).never(); verify(follows.unfollow(anything(), anything())).never();
  });

  it.each(["follow", "unfollow"] as const)("%s rejects nonexistent targets", async method => {
    when(users.get(target.alias)).thenResolve(null);
    await expect(service[method](token, target)).rejects.toMatchObject({ statusCode: 404 });
    verify(follows.follow(anything())).never(); verify(follows.unfollow(anything(), anything())).never();
  });

  it.each(["follow", "unfollow"] as const)("%s does not write with a missing actor account", async method => {
    when(users.get(actor.alias)).thenResolve(null);
    await expect(service[method](token, target)).rejects.toMatchObject({ statusCode: 404 });
    verify(follows.follow(anything())).never(); verify(follows.unfollow(anything(), anything())).never();
  });

  it.each(["follow", "unfollow"] as const)("%s exposes conflicts without retrying or changing counters separately", async method => {
    when(follows.follow(anything())).thenReject(new ConflictError("private transaction details"));
    when(follows.unfollow(anything(), anything())).thenReject(new ConflictError("private transaction details"));
    await expect(service[method](token, target)).rejects.toMatchObject({ statusCode: 409, message: expect.stringContaining("Refresh") });
    verify(users.get(target.alias)).once();
    verify(users.create(anything())).never();
    if (method === "follow") verify(follows.follow(anything())).once();
    else verify(follows.unfollow(anything(), anything())).once();
  });

  it.each(["follow", "unfollow"] as const)("%s propagates outages without automatic application retries", async method => {
    when(follows.follow(anything())).thenReject(new StorageError("outage"));
    when(follows.unfollow(anything(), anything())).thenReject(new StorageError("outage"));
    await expect(service[method](token, target)).rejects.toBeInstanceOf(StorageError);
    verify(users.get(target.alias)).once(); verify(users.create(anything())).never();
  });

  it("leaves a successful relationship intact if reading the response counts fails", async () => {
    when(users.get(target.alias)).thenResolve(stored(target.alias)).thenReject(new StorageError());
    await expect(service.follow(token, target)).rejects.toBeInstanceOf(StorageError);
    verify(follows.follow(anything())).once();
    verify(follows.unfollow(anything(), anything())).never();
  });

  it("handles a concurrent success and duplicate rejection without issuing extra mutations", async () => {
    when(follows.follow(anything())).thenResolve().thenReject(new ConflictError());
    const results = await Promise.allSettled([service.follow(token, target), service.follow(token, target)]);
    expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
    const failed = results.find(result => result.status === "rejected") as PromiseRejectedResult;
    expect(failed.reason).toMatchObject({ statusCode: 409 });
    verify(follows.follow(anything())).twice(); verify(users.create(anything())).never();
  });

  it.each([["getFollowerCount", 0], ["getFolloweeCount", 42]] as const)("%s reads persisted counters including zero", async (method, expected) => {
    when(users.get(target.alias)).thenResolve(stored(target.alias, 0, 42));
    expect(await service[method](token, target)).toBe(expected);
    verify(authorization.authorize(deepEqual(token))).once();
    verify(follows.follow(anything())).never();
  });

  it.each(["getFollowerCount", "getFolloweeCount"] as const)("%s reports missing users", async method => {
    when(users.get(target.alias)).thenResolve(null);
    await expect(service[method](token, target)).rejects.toMatchObject({ statusCode: 404 });
  });

  it.each([true, false])("reads directional follower status: %s", async present => {
    when(follows.get(actor.alias, target.alias)).thenResolve(present ? { followerAlias: actor.alias, followeeAlias: target.alias, createdAt: 1 } : null);
    expect(await service.getIsFollowerStatus(token, actor, target)).toBe(present);
    verify(follows.get(actor.alias, target.alias)).once();
    verify(follows.get(target.alias, actor.alias)).never();
  });

  it("rejects a forged is-follower actor before reading an edge", async () => {
    await expect(service.getIsFollowerStatus(token, target, actor)).rejects.toMatchObject({ statusCode: 403 });
    verify(follows.get(anything(), anything())).never();
  });

  it.each(["loadMoreFollowers", "loadMoreFollowees"] as const)("%s hydrates stored profiles in query order using aliases only", async method => {
    const direction = method === "loadMoreFollowers" ? "followers" : "followees";
    const aliases = ["@second", "@first"];
    const edges = aliases.map(alias => ({ followerAlias: direction === "followers" ? alias : target.alias,
      followeeAlias: direction === "followers" ? target.alias : alias, createdAt: 1 }));
    when(follows[direction](target.alias, anything())).thenResolve({ items: edges, cursor: "opaque-next-position" });
    when(users.get("@second")).thenResolve(stored("@second")); when(users.get("@first")).thenResolve(stored("@first"));
    const [page, hasMore] = await service[method](token, target.alias, 2, target);
    expect(page.map(Dto.user)).toEqual(aliases.map(alias => stored(alias).profile));
    expect(page.every(user => user instanceof User)).toBe(true);
    expect(JSON.stringify(page.map(Dto.user))).not.toContain("passwordHash");
    expect(hasMore).toBe(true);
    expect(capture(follows[direction]).last()[1]).toEqual({ limit: 2, afterAlias: target.alias });
  });

  it.each(["loadMoreFollowers", "loadMoreFollowees"] as const)("%s returns empty/terminal pages and does not fabricate users", async method => {
    const direction = method === "loadMoreFollowers" ? "followers" : "followees";
    when(follows[direction](target.alias, anything())).thenResolve({ items: [], cursor: null });
    expect(await service[method](token, target.alias, 5, null)).toEqual([[], false]);
    verify(follows[direction](target.alias, deepEqual({ limit: 5, afterAlias: null }))).once();
  });

  it.each(["loadMoreFollowers", "loadMoreFollowees"] as const)("%s reports nonexistent list owners", async method => {
    when(users.get(target.alias)).thenResolve(null);
    await expect(service[method](token, target.alias, 5, null)).rejects.toMatchObject({ statusCode: 404 });
    verify(follows.followers(anything(), anything())).never(); verify(follows.followees(anything(), anything())).never();
  });

  it.each([0, -1, 101, 1.5, NaN])("rejects invalid page size %s before querying", async limit => {
    await expect(service.loadMoreFollowers(token, target.alias, limit, null)).rejects.toMatchObject({ statusCode: 400 });
    verify(follows.followers(anything(), anything())).never();
  });

  it("fails rather than silently skipping a missing profile and losing the continuation position", async () => {
    when(follows.followers(target.alias, anything())).thenResolve({ items: [{ followerAlias: "@missing", followeeAlias: target.alias, createdAt: 1 }], cursor: "next" });
    await expect(service.loadMoreFollowers(token, target.alias, 5, null)).rejects.toBeInstanceOf(StorageError);
  });

  it("fails an impossible empty nonterminal page rather than allowing an infinite client loop", async () => {
    when(follows.followers(target.alias, anything())).thenResolve({ items: [], cursor: "next" });
    await expect(service.loadMoreFollowers(token, target.alias, 5, null)).rejects.toBeInstanceOf(StorageError);
  });

  it.each(["followers", "followees", "status", "follower-count", "followee-count", "follow", "unfollow"])("rejects unauthorized %s before data access", async operation => {
    when(authorization.authorize(anything())).thenReject(new UnauthorizedError());
    const invoke = () => {
      switch (operation) {
        case "followers": return service.loadMoreFollowers(token, target.alias, 5, null);
        case "followees": return service.loadMoreFollowees(token, target.alias, 5, null);
        case "status": return service.getIsFollowerStatus(token, actor, target);
        case "follower-count": return service.getFollowerCount(token, target);
        case "followee-count": return service.getFolloweeCount(token, target);
        case "follow": return service.follow(token, target);
        default: return service.unfollow(token, target);
      }
    };
    await expect(invoke()).rejects.toMatchObject({ statusCode: 401 });
    verify(users.get(anything())).never(); verify(follows.get(anything(), anything())).never();
    verify(follows.follow(anything())).never(); verify(follows.unfollow(anything(), anything())).never();
    verify(follows.followers(anything(), anything())).never(); verify(follows.followees(anything(), anything())).never();
  });
});
