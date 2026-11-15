// AI-assisted: see AI-ATTRIBUTION.md
/** @jest-environment node */
import { AuthToken, User, Status } from "tweeter-shared";
import { ClientCommunicator } from "../../src/network/ClientCommunicator";
import { ServerFacade } from "../../src/network/ServerFacade";
import { StatusService } from "../../src/model.service/StatusService";

// These tests deliberately use real fetch and deployed AWS resources, without mocks.
const url = process.env.TWEETER_SERVER_URL;
if (!url) { throw new Error("Set TWEETER_SERVER_URL to run the live integration tests"); }
const facade = new ServerFacade(new ClientCommunicator(url ?? ""));
const token = new AuthToken("milestone-3-test-session", 1);

describe("Milestone 3 live integration", () => {
  jest.setTimeout(30000);
  it("registers and reconstructs Allen Anderson plus the auth token", async () => {
    const [user, authToken] = await facade.register({ firstName: "Test", lastName: "User", alias: "@integration", password: "dummy-password", imageStringBase64: "aQ==", imageFileExtension: "png" });
    expect(user).toBeInstanceOf(User);
    expect(user.firstName).toBe("Allen");
    expect(user.lastName).toBe("Anderson");
    expect(user.alias).toBe("@allen");
    expect(authToken).toBeInstanceOf(AuthToken);
    expect(authToken.token.length).toBeGreaterThan(0);
    expect(authToken.timestamp).toBeGreaterThan(0);
  });
  it("loads and paginates actual followers from the server", async () => {
    const request = { authToken: token.dto, userAlias: "@allen", pageSize: 3, lastItem: null };
    const [first, hasMore] = await facade.loadMoreFollowers(request);
    expect(first.map(u => u.alias)).toEqual(["@amy", "@bob", "@bonnie"]);
    expect(first[0]).toBeInstanceOf(User);
    expect(first[0].name).toBe("Amy Ames");
    expect(hasMore).toBe(true);
    const [second] = await facade.loadMoreFollowers({ ...request, lastItem: first[2].dto });
    expect(second.map(u => u.alias)).toEqual(["@chris", "@cindy", "@dan"]);
  });
  it("returns the expected dummy follower and followee count ranges", async () => {
    const request = { authToken: token.dto, userAlias: "@allen" };
    for (const count of [await facade.getFollowerCount(request), await facade.getFolloweeCount(request)]) {
      expect(Number.isInteger(count)).toBe(true);
      expect(count).toBeGreaterThanOrEqual(1);
      expect(count).toBeLessThanOrEqual(10);
    }
  });
  it("loads a successful story page through StatusService", async () => {
    const service = new StatusService(facade);
    const [items, hasMore] = await service.loadMoreStoryItems(token, "@allen", 3, null);
    expect(items).toHaveLength(3);
    expect(items[0]).toBeInstanceOf(Status);
    expect(items[0].post).toContain("Post 0 0");
    expect(items[0].user).toBeInstanceOf(User);
    expect(items[0].user.name).toBe("Allen Anderson");
    expect(items[0].timestamp).toBe(0);
    expect(items[0].segments.some(segment => segment.text.includes("byu.edu"))).toBe(true);
    expect(hasMore).toBe(true);
    const [next] = await service.loadMoreStoryItems(token, "@allen", 3, items[2]);
    expect(next[0].post).toContain("Post 0 3");
  });
});
