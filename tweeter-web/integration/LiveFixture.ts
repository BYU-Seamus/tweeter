// AI-assisted: see AI-ATTRIBUTION.md
import { randomBytes, randomUUID } from "node:crypto";
import { AuthToken, Dto, Status, User } from "tweeter-shared";
import { ServerFacade } from "../src/network/ServerFacade";

export const apiUrl = process.env.TWEETER_API_URL?.replace(/\/$/, "");
if (!apiUrl) throw new Error("Set TWEETER_API_URL to the verified development API URL");
export const facade = new ServerFacade(apiUrl);
export const runScope = process.env.TWEETER_TEST_SCOPE ?? randomUUID().slice(0, 12);
if (!/^[A-Za-z0-9-]{1,32}$/.test(runScope)) throw new Error("TWEETER_TEST_SCOPE must contain 1–32 letters, digits or hyphens");
export const password = process.env.TWEETER_TEST_PASSWORD ?? randomBytes(24).toString("base64url");
export const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
export interface Account { user: User; token: AuthToken; }
export const aliasFor = (name: string) => `@it-${runScope}-${name}`;
export async function register(name: string): Promise<Account> {
  const [user, token] = await facade.register({ alias: aliasFor(name), password, firstName: "Integration", lastName: name,
    imageStringBase64: png, imageFileExtension: "png" });
  return { user, token };
}
export const auth = (account: Account) => ({ authToken: Dto.token(account.token) });
export const selected = (account: Account, target: User) => ({ ...auth(account), user: Dto.user(target) });
export async function http(path: string, body: unknown) {
  const response = await fetch(`${apiUrl}${path}`, { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://localhost:5173" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(40_000) });
  return { status: response.status, headers: response.headers, body: await response.json() };
}
export async function eventually<T>(operation: () => Promise<T>, accepted: (value: T) => boolean, timeoutMs = 60_000): Promise<T> {
  const until = Date.now() + timeoutMs;
  let last: T;
  do {
    last = await operation();
    if (accepted(last)) return last;
    await new Promise(resolve => setTimeout(resolve, 1000));
  } while (Date.now() < until);
  throw new Error("Timed out waiting for expected persistent API state");
}
export async function post(account: Account, text: string, intent: string = randomUUID()): Promise<void> {
  const until = Date.now() + 90_000;
  do {
    try {
      await facade.postStatus({ ...auth(account), newStatus: { post: text, user: Dto.user(account.user), timestamp: 0 }, requestId: intent });
      return;
    } catch (error) {
      if ((error as { statusCode?: number }).statusCode !== 503 || Date.now() >= until) throw error;
      await new Promise(resolve => setTimeout(resolve, 1500));
    }
  } while (true);
}
export async function timeline(account: Account, kind: "feed" | "story", alias = account.user.alias, size = 5): Promise<Status[]> {
  const received: Status[] = [];
  let cursor: Status | null = null;
  for (let page = 0; page < 100; page++) {
    const result: [Status[], boolean] = await facade[kind === "feed" ? "loadMoreFeedItems" : "loadMoreStoryItems"]({ ...auth(account), userAlias: alias, pageSize: size,
      lastItem: cursor ? Dto.status(cursor) : null });
    const [items, more] = result;
    received.push(...items);
    if (!more) return received;
    if (!items.length) throw new Error("Nonterminal timeline page cannot be empty");
    cursor = items[items.length - 1];
  }
  throw new Error("Timeline exceeded bounded pagination");
}
