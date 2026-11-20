// AI-assisted: see AI-ATTRIBUTION.md
import { APIGatewayProxyEvent, Context } from "aws-lambda";
import { AuthToken, Dto, User } from "tweeter-shared";
import { anything, deepEqual, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { followHandler } from "../src/handler/FollowHandler";
import { FollowService } from "../src/service/FollowService";

type Operation = Parameters<typeof followHandler>[0];
const operations: Operation[] = ["followers", "followees", "is-follower", "follower-count", "followee-count", "follow", "unfollow"];

describe("FollowHandler", () => {
  let service: FollowService;
  const authToken = new AuthToken("dummy", 123);
  const user = new User("Allen", "Anderson", "@allen", "image");
  const selected = new User("Amy", "Ames", "@amy", "other-image");
  const userRequest = { authToken: Dto.token(authToken), user: Dto.user(user) };
  const pageRequest = { authToken: Dto.token(authToken), userAlias: "@allen", pageSize: 5, lastUser: null };
  beforeEach(() => { service = mock<FollowService>(); });

  async function invoke(operation: Operation, body: unknown, base64 = false) {
    const serialized = typeof body === "string" ? body : JSON.stringify(body);
    const result = await followHandler(operation, instance(service))({
      body: base64 ? Buffer.from(serialized).toString("base64") : serialized, isBase64Encoded: base64,
    } as APIGatewayProxyEvent, {} as Context, () => {});
    if (!result) throw new Error("Expected a proxy response");
    return { ...result, json: JSON.parse(result.body) };
  }

  it.each(["followers", "followees"] as const)("%s reconstructs cursors and returns explicit user DTOs", async (operation) => {
    const method = operation === "followers" ? "loadMoreFollowers" : "loadMoreFollowees";
    for (const last of [null, selected]) {
      when(service[method](deepEqual(authToken), "@allen", 5, deepEqual(last))).thenResolve([[user], last === null]);
      const response = await invoke(operation, { ...pageRequest, lastUser: last ? Dto.user(last) : null });
      expect(response.statusCode).toBe(200);
      expect(response.json).toEqual({ success: true, users: [Dto.user(user)], hasMore: last === null });
      verify(service[method](deepEqual(authToken), "@allen", 5, deepEqual(last))).once();
    }
  });

  it("returns an empty final page", async () => {
    when(service.loadMoreFollowers(anything(), anything(), anything(), anything())).thenResolve([[], false]);
    expect((await invoke("followers", pageRequest)).json).toEqual({ success: true, users: [], hasMore: false });
  });

  it.each([true, false])("preserves follower status %s and the direction of the relationship", async (isFollower) => {
    when(service.getIsFollowerStatus(deepEqual(authToken), deepEqual(user), deepEqual(selected))).thenResolve(isFollower);
    const response = await invoke("is-follower", { ...userRequest, selectedUser: Dto.user(selected) });
    expect(response.statusCode).toBe(200);
    expect(response.json).toEqual({ success: true, isFollower });
    verify(service.getIsFollowerStatus(deepEqual(authToken), deepEqual(user), deepEqual(selected))).once();
  });

  it.each(["follower-count", "followee-count"] as const)("delegates %s for the selected user", async (operation) => {
    const method = operation === "follower-count" ? "getFollowerCount" : "getFolloweeCount";
    when(service[method](deepEqual(authToken), deepEqual(user))).thenResolve(8);
    const response = await invoke(operation, userRequest);
    expect(response.statusCode).toBe(200);
    expect(response.json).toEqual({ success: true, count: 8 });
    verify(service[method](deepEqual(authToken), deepEqual(user))).once();
  });

  it.each(["follow", "unfollow"] as const)("delegates %s and preserves the two count fields", async (operation) => {
    when(service[operation](deepEqual(authToken), deepEqual(user))).thenResolve([7, 3]);
    const response = await invoke(operation, userRequest);
    expect(response.statusCode).toBe(200);
    expect(response.json).toEqual({ success: true, followerCount: 7, followeeCount: 3 });
    verify(service[operation](deepEqual(authToken), deepEqual(user))).once();
  });

  it("accepts base64-encoded API Gateway bodies and supplies CORS", async () => {
    when(service.follow(anything(), anything())).thenResolve([7, 3]);
    const response = await invoke("follow", userRequest, true);
    expect(response.statusCode).toBe(200);
    expect(response.headers).toEqual({ "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" });
  });

  it.each(operations)("rejects missing tokens for %s", async (operation) => {
    const response = await invoke(operation, {});
    expect(response.statusCode).toBe(400);
    expect(response.json).toEqual({ success: false, message: "authToken is required" });
  });

  it.each<[Operation, unknown]>([
    ["followers", "{"], ["follow", []], ["unfollow", null],
    ["follow", { ...userRequest, authToken: [] }],
    ["follow", { ...userRequest, authToken: { token: "", timestamp: 123 } }],
    ["follow", { ...userRequest, authToken: { token: "x", timestamp: "123" } }],
    ["followers", { ...pageRequest, userAlias: " " }],
    ...[0, -1, 101, 1.5, "5", null, Number.MAX_SAFE_INTEGER + 1].map(pageSize => ["followers", { ...pageRequest, pageSize }] as [Operation, unknown]),
    ["followees", { ...pageRequest, lastUser: undefined }],
    ["followees", { ...pageRequest, lastUser: {} }],
    ["followers", { ...pageRequest, lastUser: { ...Dto.user(user), imageUrl: 5 } }],
    ["is-follower", userRequest],
    ["is-follower", { ...userRequest, selectedUser: [] }],
    ["follow", { ...userRequest, user: "@allen" }],
    ["follower-count", { ...userRequest, user: { ...Dto.user(user), alias: "" } }],
    ["followee-count", { ...userRequest, user: { ...Dto.user(user), firstName: null } }],
  ])("rejects malformed %s requests before calling the service", async (operation, body) => {
    const response = await invoke(operation, body);
    expect(response.statusCode).toBe(400);
    expect(response.json.success).toBe(false);
    expect(response.json.message).toEqual(expect.any(String));
    expect(response.headers?.["Access-Control-Allow-Origin"]).toBe("*");
    verify(service.loadMoreFollowers(anything(), anything(), anything(), anything())).never();
    verify(service.loadMoreFollowees(anything(), anything(), anything(), anything())).never();
    verify(service.getIsFollowerStatus(anything(), anything(), anything())).never();
    verify(service.getFollowerCount(anything(), anything())).never();
    verify(service.getFolloweeCount(anything(), anything())).never();
    verify(service.follow(anything(), anything())).never();
    verify(service.unfollow(anything(), anything())).never();
  });

  it.each(operations)("returns a generic error with CORS when %s rejects", async (operation) => {
    const error = new Error("private failure");
    when(service.loadMoreFollowers(anything(), anything(), anything(), anything())).thenReject(error);
    when(service.loadMoreFollowees(anything(), anything(), anything(), anything())).thenReject(error);
    when(service.getIsFollowerStatus(anything(), anything(), anything())).thenReject(error);
    when(service.getFollowerCount(anything(), anything())).thenReject(error);
    when(service.getFolloweeCount(anything(), anything())).thenReject(error);
    when(service.follow(anything(), anything())).thenReject(error);
    when(service.unfollow(anything(), anything())).thenReject(error);
    const response = await invoke(operation, { ...pageRequest, ...userRequest, selectedUser: Dto.user(selected) });
    expect(response.statusCode).toBe(500);
    expect(response.json).toEqual({ success: false, message: "Internal server error" });
    expect(response.headers?.["Access-Control-Allow-Origin"]).toBe("*");
  });
});
