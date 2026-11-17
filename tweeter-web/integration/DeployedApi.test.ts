// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, Dto, Status, User } from "tweeter-shared";
import { ServerFacade } from "../src/network/ServerFacade";
import { StatusService } from "../src/model.service/StatusService";

const apiUrl = process.env.TWEETER_API_URL;
if (!apiUrl?.trim()) throw new Error("Set TWEETER_API_URL to the deployed API base URL before running integration tests");
const facade = new ServerFacade(apiUrl);
const statusService = new StatusService(facade);
const aliases = ["@allen", "@amy", "@bob", "@bonnie", "@chris", "@cindy", "@dan", "@dee", "@elliott", "@elizabeth", "@frank", "@fran", "@gary", "@giovanna", "@henry", "@helen", "@igor", "@isabel", "@justin", "@jill", "@kent", "@kathy"];
let user: User;
let authToken: AuthToken;

function expectSession(session: [User, AuthToken]) {
  const [account, token] = session;
  expect(account).toBeInstanceOf(User);
  expect(account.alias).toBe("@allen");
  expect(account.name).toBe("Allen Anderson");
  expect(account.imageUrl).toMatch(/^https:\/\//);
  expect(token).toBeInstanceOf(AuthToken);
  expect(token.token.trim().length).toBeGreaterThan(0);
  expect(Number.isFinite(token.timestamp)).toBe(true);
  expect(token.timestamp).toBeGreaterThan(0);
}
function expectDummyCount(count: number) {
  expect(Number.isInteger(count)).toBe(true);
  expect(count).toBeGreaterThanOrEqual(1);
  expect(count).toBeLessThanOrEqual(10);
}

beforeAll(async () => {
  [user, authToken] = await facade.login({ alias: "@integration", password: "dummy-password" });
  expectSession([user, authToken]);
});

describe("ServerFacade against the deployed dummy API (no mocks)", () => {
  it("registers and reconstructs the expected dummy session", async () => {
    expectSession(await facade.register({ alias: "@integration-new", password: "dummy-password", firstName: "Integration", lastName: "User", imageStringBase64: "AQID", imageFileExtension: "png" }));
  });
  it("logs in and reconstructs the expected dummy session", async () => {
    expectSession(await facade.login({ alias: "@integration", password: "dummy-password" }));
  });
  it("finds a known user with usable domain methods", async () => {
    const found = await facade.getUser({ authToken: Dto.token(authToken), alias: "@amy" });
    expect(found).toBeInstanceOf(User);
    expect(found?.alias).toBe("@amy");
    expect(found?.name).toBe("Amy Ames");
  });
  it("returns null for a missing user", async () => {
    expect(await facade.getUser({ authToken: Dto.token(authToken), alias: "@integration-missing" })).toBeNull();
  });
  it.each(["loadMoreFollowers", "loadMoreFollowees"] as const)("%s follows serialized last-user cursors and omits the selected alias", async (method) => {
    const received: string[] = [];
    let lastUser: User | null = null;
    for (let page = 0; page < 5; page++) {
      const pageResult: [User[], boolean] = await facade[method]({ authToken: Dto.token(authToken), userAlias: user.alias, pageSize: 5, lastUser: lastUser ? Dto.user(lastUser) : null });
      const users: User[] = pageResult[0];
      const hasMore: boolean = pageResult[1];
      expect(users).toHaveLength(page < 4 ? 5 : 1);
      expect(hasMore).toBe(page < 4);
      for (const item of users) { expect(item).toBeInstanceOf(User); expect(item.name.length).toBeGreaterThan(0); }
      received.push(...users.map(item => item.alias));
      lastUser = users[users.length - 1];
    }
    expect(received).toEqual(aliases.slice(1));
    expect(await facade[method]({ authToken: Dto.token(authToken), userAlias: user.alias, pageSize: 5, lastUser: Dto.user(lastUser!) })).toEqual([[], false]);
  });
  it.each(["getFollowerCount", "getFolloweeCount"] as const)("%s returns a valid dummy count", async (method) => {
    expectDummyCount(await facade[method]({ authToken: Dto.token(authToken), user: Dto.user(user) }));
  });
  it("returns a boolean follower status", async () => {
    const selected = new User("Amy", "Ames", "@amy", "image");
    expect(typeof await facade.getIsFollowerStatus({ authToken: Dto.token(authToken), user: Dto.user(user), selectedUser: Dto.user(selected) })).toBe("boolean");
  });
  it.each(["follow", "unfollow"] as const)("%s returns both selected-user counts", async (method) => {
    const result = await facade[method]({ authToken: Dto.token(authToken), user: Dto.user(user) });
    expect(result).toHaveLength(2);
    result.forEach(expectDummyCount);
  });
  it("logs out successfully", async () => {
    expect(await facade.logout({ authToken: Dto.token(authToken) })).toBeUndefined();
  });
});

describe("StatusService against the deployed dummy API (no mocks)", () => {
  it.each(["loadMoreFeedItems", "loadMoreStoryItems"] as const)("%s retrieves the expected statuses and nested domain behavior through every cursor", async (method) => {
    const received: Status[] = [];
    let cursor: Status | null = null;
    for (let page = 0; page < 7; page++) {
      const pageResult: [Status[], boolean] = await statusService[method](authToken, user.alias, 7, cursor);
      const items: Status[] = pageResult[0];
      const hasMore: boolean = pageResult[1];
      expect(items).toHaveLength(page < 6 ? 7 : 2);
      expect(hasMore).toBe(page < 6);
      for (const item of items) {
        const index = received.length;
        expect(item).toBeInstanceOf(Status);
        expect(item.user).toBeInstanceOf(User);
        expect(item.user.alias).toBe(aliases[index % 22]);
        expect(item.timestamp).toBe(index * 30000000000);
        expect(item.post).toMatch(new RegExp(`^Post ${Math.floor(index / 22)} ${index % 22}\\n`));
        expect(item.formattedDate.length).toBeGreaterThan(0);
        expect(item.segments.some(segment => segment.text.includes("http://byu.edu"))).toBe(true);
        expect(item.equals(Dto.toStatus(Dto.status(item)))).toBe(true);
        received.push(item);
      }
      cursor = items[items.length - 1];
    }
    expect(received).toHaveLength(44);
    expect(await statusService[method](authToken, user.alias, 7, cursor)).toEqual([[], false]);
  });
  it("acknowledges posting without inserting into dummy story data", async () => {
    const before = await statusService.loadMoreStoryItems(authToken, user.alias, 50, null);
    expect(await statusService.postStatus(authToken, new Status("Integration @amy\nhttps://byu.edu", user, Date.now()))).toBeUndefined();
    const after = await statusService.loadMoreStoryItems(authToken, user.alias, 50, null);
    expect(after[0].map(Dto.status)).toEqual(before[0].map(Dto.status));
    expect(after[1]).toBe(false);
  });
});
