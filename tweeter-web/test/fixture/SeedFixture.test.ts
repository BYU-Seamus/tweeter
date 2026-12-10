// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, User, LoginRequest, RegisterRequest, AuthenticatedRequest, FollowUserRequest, IsFollowerRequest, UserPageRequest } from "tweeter-shared";
import { FixtureApi, seedFixture } from "../../scripts/load-fixture/SeedFixture";
import { FixtureState, fixtureAlias } from "../../scripts/load-fixture/FixtureState";

/** Retained fake server state survives fresh seed invocations and lost responses. */
class RetainedApi implements FixtureApi {
  users = new Map<string, { user: User; password: string }>();
  tokens = new Map<string, string>();
  followers = new Set<string>();
  registerWrites = 0;
  followWrites = 0;
  lostRegistration = false;
  lostFollow = false;
  duplicatePage = false;
  unknownLogins = 0;
  async login(request: LoginRequest): Promise<[User, AuthToken]> {
    const value = this.users.get(request.alias);
    if (!value) this.unknownLogins++;
    if (!value || value.password !== request.password) throw { statusCode: 401 };
    const token = new AuthToken(`session-${this.tokens.size}-${request.alias}`, 0);
    this.tokens.set(token.token, request.alias);
    return [value.user, token];
  }
  async register(request: RegisterRequest): Promise<[User, AuthToken]> {
    if (this.users.has(request.alias)) throw { statusCode: 409 };
    this.users.set(request.alias, { user: new User(request.firstName, request.lastName, request.alias, "photo"), password: request.password });
    this.registerWrites++;
    if (this.lostRegistration) { this.lostRegistration = false; throw { statusCode: 503 }; }
    return this.login(request);
  }
  async logout(request: AuthenticatedRequest) { this.tokens.delete(request.authToken.token); }
  private actor(request: AuthenticatedRequest) {
    const alias = this.tokens.get(request.authToken.token);
    if (!alias) throw { statusCode: 401 };
    return alias;
  }
  async getIsFollowerStatus(request: IsFollowerRequest) { return this.followers.has(this.actor(request)); }
  async follow(request: FollowUserRequest): Promise<[number, number]> {
    const alias = this.actor(request);
    if (this.followers.has(alias)) throw { statusCode: 409 };
    this.followers.add(alias); this.followWrites++;
    if (this.lostFollow) { this.lostFollow = false; throw { statusCode: 503 }; }
    return [this.followers.size, 1];
  }
  async getFollowerCount(_request: FollowUserRequest) { return this.followers.size; }
  async getFolloweeCount(request: FollowUserRequest) { return this.followers.has(this.actor(request)) ? 1 : 0; }
  async loadMoreFollowers(request: UserPageRequest): Promise<[User[], boolean]> {
    this.actor(request);
    const all = [...this.followers].sort();
    const remaining = all.filter(alias => !request.lastUser || alias > request.lastUser.alias);
    const selected = remaining.slice(0, request.pageSize);
    const users = selected.map(alias => this.users.get(alias)!.user);
    if (this.duplicatePage && users.length) users.push(users[0]);
    return [users, remaining.length > selected.length];
  }
}
const initial = (followers = 3): FixtureState => ({ version: 1, apiUrl: "https://example.test", scope: "seed-test", followers,
  password: "a".repeat(32), nextMember: 0 });
const options = { pauseMs: 0, retryDelayMs: 1, retryTimeoutMs: 100, verifyTimeoutMs: 100 };

it("seeds and verifies all 10000 followers, then reruns without changing accounts, edges or counts", async () => {
  const api = new RetainedApi();
  const save = jest.fn(async (_state: FixtureState) => {});
  const first = await seedFixture(api, initial(10_000), save, { ...options, concurrency: 8 });
  expect(first.complete).toBe(true);
  expect(first.state.nextMember).toBe(10_000);
  expect(first.state.verifiedAt).toBeTruthy();
  expect(api.users.size).toBe(10_001);
  expect(api.followers.size).toBe(10_000);
  expect(api.tokens.size).toBe(0);
  expect(api.unknownLogins).toBe(1); // Only the initial author lookup; new members register directly.
  const again = await seedFixture(api, first.state, save, options);
  expect(again.complete).toBe(true);
  expect(api.registerWrites).toBe(10_001);
  expect(api.followWrites).toBe(10_000);
  expect(api.tokens.size).toBe(0);
}, 15_000);

it("reconciles registration and follow writes after lost acknowledgements", async () => {
  const api = new RetainedApi();
  api.lostRegistration = true; api.lostFollow = true;
  const result = await seedFixture(api, initial(), async () => {}, options);
  expect(result.complete).toBe(true);
  expect(api.registerWrites).toBe(4);
  expect(api.followWrites).toBe(3);
  expect(api.tokens.size).toBe(0);
});

it("resumes partial runs and interrupted checkpoints with the same owned accounts", async () => {
  const api = new RetainedApi();
  const state = initial();
  const partial = await seedFixture(api, state, async () => {}, { ...options, maxMembers: 1 });
  expect(partial.complete).toBe(false);
  expect(partial.state.nextMember).toBe(1);
  expect(partial.state.verifiedAt).toBeUndefined();
  const stopped = jest.fn(async () => { throw new Error("disk full"); });
  await expect(seedFixture(api, partial.state, stopped, options)).rejects.toThrow("disk full");
  expect(api.followers.size).toBe(2);
  expect(api.tokens.size).toBe(0);
  const final = await seedFixture(api, partial.state, async () => {}, options);
  expect(final.complete).toBe(true);
  expect(api.registerWrites).toBe(4);
  expect(api.followWrites).toBe(3);
});

it("preserves an unrelated account that collides with the requested alias", async () => {
  const api = new RetainedApi(), state = initial();
  const alias = fixtureAlias(state, 0);
  const owner = { user: new User("Real", "Owner", alias, "original"), password: "different" };
  api.users.set(alias, owner);
  await expect(seedFixture(api, state, async () => {}, options)).rejects.toMatchObject({ statusCode: 409 });
  expect(api.users.get(alias)).toBe(owner);
  expect(api.followWrites).toBe(0);
});

it("settles concurrent failures and only checkpoints the contiguous successful prefix", async () => {
  const api = new RetainedApi(), state = initial(8);
  const blocked = fixtureAlias(state, 1);
  api.users.set(blocked, { user: new User("Other", "Owner", blocked, "original"), password: "different" });
  const checkpoints: FixtureState[] = [];
  await expect(seedFixture(api, state, async next => { checkpoints.push(next); }, { ...options, concurrency: 4 }))
    .rejects.toMatchObject({ statusCode: 409 });
  expect(checkpoints.map(next => next.nextMember)).toEqual([1]);
  expect(api.followers.has(fixtureAlias(state, 2))).toBe(true);
  expect(api.followers.has(fixtureAlias(state, 3))).toBe(true);
  expect(api.tokens.size).toBe(0);
  // After operator resolution of the collision, resume from the safe prefix.
  api.users.delete(blocked);
  const done = await seedFixture(api, checkpoints[0], async () => {}, { ...options, concurrency: 4 });
  expect(done.complete).toBe(true);
  expect(api.followWrites).toBe(8);
  expect(api.tokens.size).toBe(0);
});

it("retries bounded follow version conflicts after checking the strong edge", async () => {
  const api = new RetainedApi();
  const follow = api.follow.bind(api);
  let calls = 0;
  api.follow = async request => { if (calls++ === 0) throw { statusCode: 409 }; return follow(request); };
  const done = await seedFixture(api, initial(), async () => {}, { ...options, concurrency: 4 });
  expect(done.complete).toBe(true);
  expect(api.followWrites).toBe(3);
});

it("rejects missing recipients, inconsistent counts and duplicate pages instead of claiming success", async () => {
  const api = new RetainedApi();
  const complete = await seedFixture(api, initial(), async () => {}, options);
  api.followers.delete(fixtureAlias(complete.state, 0));
  await expect(seedFixture(api, complete.state, async () => {}, options)).rejects.toThrow("counts differ");
  api.followers.add(fixtureAlias(complete.state, 0)); api.duplicatePage = true;
  await expect(seedFixture(api, complete.state, async () => {}, options)).rejects.toThrow("duplicate or unordered");
  expect(api.tokens.size).toBe(0);
});
