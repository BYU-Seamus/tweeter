// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, Dto, User } from "tweeter-shared";
import { ServerFacade } from "../../src/network/ServerFacade";
import { waitForState } from "../../integration/AsyncState";
import { FixtureState, fixtureAlias } from "./FixtureState";

export type FixtureApi = Pick<ServerFacade, "login" | "register" | "logout" | "follow" | "getIsFollowerStatus" |
  "getFollowerCount" | "getFolloweeCount" | "loadMoreFollowers">;
export interface SeedOptions {
  maxMembers?: number;
  pauseMs?: number;
  retryTimeoutMs?: number;
  retryDelayMs?: number;
  verifyTimeoutMs?: number;
}
interface Account { user: User; token: AuthToken; }
const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const statusCode = (error: unknown) => (error as { statusCode?: number } | null)?.statusCode;
const auth = (account: Account) => ({ authToken: Dto.token(account.token) });
const selected = (account: Account, target: User) => ({ ...auth(account), user: Dto.user(target) });

/** Seed only owned API accounts. Application transactions maintain counts, versions and membership history. */
export async function seedFixture(api: FixtureApi, state: FixtureState,
  save: (next: FixtureState) => Promise<void>, options: SeedOptions = {}, progress: (nextMember: number) => void = () => {}) {
  const { maxMembers = state.followers, pauseMs = 1000, retryTimeoutMs = 90_000, retryDelayMs = 5000, verifyTimeoutMs = 120_000 } = options;
  if (!Number.isInteger(maxMembers) || maxMembers < 1 || !Number.isFinite(pauseMs) || pauseMs < 0 ||
    [retryTimeoutMs, retryDelayMs, verifyTimeoutMs].some(value => !Number.isFinite(value) || value <= 0)) {
    throw new Error("Fixture limits and timing options are invalid");
  }
  const stop = Math.min(state.followers, state.nextMember + maxMembers);
  async function request<T>(operation: () => Promise<T>): Promise<T> {
    if (pauseMs) await pause(pauseMs);
    return operation();
  }
  async function retry<T>(operation: () => Promise<T>): Promise<T> {
    const until = Date.now() + retryTimeoutMs;
    for (;;) {
      try { return await operation(); }
      catch (error) {
        const timeout = error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name);
        if ((!([429, 500, 503].includes(statusCode(error) ?? 0)) && !(error instanceof TypeError) && !timeout) || Date.now() >= until) throw error;
        await pause(Math.min(retryDelayMs, Math.max(0, until - Date.now())));
      }
    }
  }
  async function account(member: number | "author"): Promise<Account> {
    const alias = fixtureAlias(state, member);
    return retry(async () => {
      try {
        const [user, token] = await request(() => api.login({ alias, password: state.password }));
        return { user, token };
      } catch (error) { if (statusCode(error) !== 401) throw error; }
      const [user, token] = await request(() => api.register({ alias, password: state.password,
        firstName: "Load", lastName: member === "author" ? "Author" : `Member ${member}`,
        imageStringBase64: png, imageFileExtension: "png" }));
      return { user, token };
    });
  }
  async function logout(value: Account) {
    await retry(async () => {
      try { await request(() => api.logout(auth(value))); }
      catch (error) { if (statusCode(error) !== 401) throw error; }
    });
  }
  const author = await account("author");
  const authorUser = author.user;
  // Never retain an idle author session throughout a multi-hour seed.
  await logout(author);
  if (state.verifiedAt) {
    state = { ...state, verifiedAt: undefined };
    await save(state);
  }
  for (let member = state.nextMember; member < stop; member++) {
    const actor = await account(member);
    try {
      await retry(async () => {
        const query = { ...selected(actor, actor.user), selectedUser: Dto.user(authorUser) };
        if (!await request(() => api.getIsFollowerStatus(query))) {
          try { await request(() => api.follow(selected(actor, authorUser))); }
          catch (error) {
            // A competing/uncertain request can have committed the same owned edge.
            if (statusCode(error) !== 409 || !await request(() => api.getIsFollowerStatus(query))) throw error;
          }
        }
      });
      const count = await retry(() => request(() => api.getFolloweeCount(selected(actor, actor.user))));
      if (count !== 1) throw new Error("Fixture member has unexpected relationships; preserve them and inspect this scope");
    } finally { await logout(actor); }
    const next = { ...state, nextMember: member + 1 };
    await save(next);
    state = next;
    progress(state.nextMember);
  }
  if (state.nextMember < state.followers) return { state, complete: false };

  const verifier = await account("author");
  try {
    const followerCount = await retry(() => request(() => api.getFollowerCount(selected(verifier, verifier.user))));
    const followeeCount = await retry(() => request(() => api.getFolloweeCount(selected(verifier, verifier.user))));
    if (followerCount !== state.followers || followeeCount !== 0) throw new Error("Fixture author counts differ from the expected graph");
    const expected = Array.from({ length: state.followers }, (_, index) => fixtureAlias(state, index));
    await waitForState(async () => {
      const aliases: string[] = [];
      let lastUser: ReturnType<typeof Dto.user> | null = null;
      for (let page = 0; page < Math.ceil(state.followers / 100) + 2; page++) {
        const [users, more]: [User[], boolean] = await retry(() => request(() => api.loadMoreFollowers({
          ...auth(verifier), userAlias: verifier.user.alias, pageSize: 100, lastUser })));
        if (users.length > 100 || (more && !users.length)) throw new Error("Invalid follower page");
        for (const user of users) {
          if (lastUser && user.alias <= lastUser.alias) throw new Error("Follower pages contain duplicate or unordered aliases");
          if (!user.alias.startsWith(`@load-${state.scope}-member-`)) throw new Error("Unexpected follower outside the fixture scope");
          aliases.push(user.alias);
          lastUser = Dto.user(user);
        }
        if (!more) return aliases;
      }
      throw new Error("Follower pagination exceeded its bound");
    }, aliases => aliases.length === expected.length && aliases.every((alias, index) => alias === expected[index]), verifyTimeoutMs);
    const next = { ...state, verifiedAt: new Date().toISOString() };
    await save(next);
    return { state: next, complete: true };
  } finally { await logout(verifier); }
}
