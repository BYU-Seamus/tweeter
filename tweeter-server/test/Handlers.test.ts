// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, Status, User } from "tweeter-shared";
import * as handlers from "../src/lambda";

const authToken = { token: "dummy-session", timestamp: 1 };
const base = { authToken, userAlias: "@allen", pageSize: 3, lastItem: null };

describe("Lambda validation and DTO boundaries", () => {
  it("rejects empty credentials as a bad request", async () => {
    await expect(handlers.login({ alias: "", password: "password" })).rejects.toThrow("[bad-request]");
  });
  it.each([null, [], "invalid", {}, { ...base, pageSize: 0 }, { ...base, pageSize: 1.5 }, { ...base, pageSize: 101 }, { ...base, lastItem: {} }])("rejects an invalid page %#", async request => {
    await expect(handlers.followers(request)).rejects.toThrow("[bad-request]");
  });
  it("returns Allen Anderson and a reconstructable auth token on registration", async () => {
    const result = await handlers.register({ alias: "@new", password: "dummy", firstName: "New", lastName: "User", imageStringBase64: "aQ==", imageFileExtension: "png" });
    expect(User.fromDto(result.user).name).toBe("Allen Anderson");
    expect(AuthToken.fromDto(result.authToken).token.length).toBeGreaterThan(0);
  });
  it("paginates followers without repeating items or including the selected user", async () => {
    const first = await handlers.followers(base);
    expect(first.items.map(u => u.alias)).toEqual(["@amy", "@bob", "@bonnie"]);
    const second = await handlers.followers({ ...base, lastItem: first.items[2] });
    expect(second.items.map(u => u.alias)).toEqual(["@chris", "@cindy", "@dan"]);
    expect(first.hasMore).toBe(true);
  });
  it("finishes at the end of the followers list", async () => {
    const first = await handlers.followers({ ...base, pageSize: 100 });
    expect(first.items).toHaveLength(21);
    expect(first.hasMore).toBe(false);
    const empty = await handlers.followers({ ...base, lastItem: first.items[20] });
    expect(empty.items).toEqual([]);
    expect(empty.hasMore).toBe(false);
  });
  it("reconstructs a story cursor including its nested user", async () => {
    const first = await handlers.story(base);
    const second = await handlers.story({ ...base, lastItem: first.items[2] });
    expect(second.items[0].post).toContain("Post 0 3");
    expect(Status.fromDto(first.items[0]).formattedDate).toBeTruthy();
    expect(Status.fromDto(first.items[0]).user).toBeInstanceOf(User);
  });
  it("rejects a malformed posted status", async () => {
    await expect(handlers.postStatus({ authToken, status: { post: "", user: {}, timestamp: "bad" } })).rejects.toThrow("[bad-request]");
  });
  it("preserves existing local-storage JSON conversions", () => {
    const user = new User("A", "B", "@ab", "image.png");
    const status = new Status("Hello @ab", user, 0);
    expect(User.fromJson(user.toJson())?.equals(user)).toBe(true);
    expect(Status.fromJson(status.toJson())?.equals(status)).toBe(true);
    expect(Status.fromDto(status.dto).equals(status)).toBe(true);
  });
});

it("maps unexpected service exceptions without exposing their details", async () => {
  const { handler } = await import("../src/handler/Validation");
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  try {
    const operation = handler(() => {}, async () => { throw new Error("private implementation detail"); });
    await expect(operation({})).rejects.toThrow("[internal-server-error] Server operation failed");
    expect(log).toHaveBeenCalledWith("Server operation failed", "Error");
  } finally {
    log.mockRestore();
  }
});
