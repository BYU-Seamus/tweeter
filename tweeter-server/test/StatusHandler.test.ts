// AI-assisted: see AI-ATTRIBUTION.md
import { APIGatewayProxyEvent, Context } from "aws-lambda";
import { AuthToken, Dto, Status, User } from "tweeter-shared";
import { anything, capture, deepEqual, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { statusHandler } from "../src/handler/StatusHandler";
import { StatusService } from "../src/service/StatusService";

type Operation = Parameters<typeof statusHandler>[0];
const operations: Operation[] = ["feed", "story", "post"];

describe("StatusHandler", () => {
  let service: StatusService;
  const authToken = new AuthToken("dummy", 123);
  const user = new User("Allen", "Anderson", "@allen", "image");
  const item = new Status("Hello @amy\nhttps://byu.edu", user, 0);
  const pageRequest = { authToken: Dto.token(authToken), userAlias: "@allen", pageSize: 5, lastItem: null };
  const requestId = "posting-request-0001";
  const postRequest = { authToken: Dto.token(authToken), newStatus: Dto.status(item), requestId };
  beforeEach(() => { service = mock<StatusService>(); });

  async function invoke(operation: Operation, body: unknown, base64 = false) {
    const serialized = typeof body === "string" ? body : JSON.stringify(body);
    const result = await statusHandler(operation, instance(service))({
      body: base64 ? Buffer.from(serialized).toString("base64") : serialized, isBase64Encoded: base64,
    } as APIGatewayProxyEvent, {} as Context, () => {});
    if (!result) throw new Error("Expected a proxy response");
    return { ...result, json: JSON.parse(result.body) };
  }

  it.each(["feed", "story"] as const)("%s delegates null and reconstructed status cursors and returns only DTO fields", async (operation) => {
    const method = operation === "feed" ? "loadMoreFeedItems" : "loadMoreStoryItems";
    for (const cursor of [null, item]) {
      when(service[method](deepEqual(authToken), "@allen", 5, deepEqual(cursor))).thenResolve([[item], cursor === null]);
      const response = await invoke(operation, { ...pageRequest, lastItem: cursor ? Dto.status(cursor) : null });
      expect(response.statusCode).toBe(200);
      expect(response.json).toEqual({ success: true, statuses: [Dto.status(item)], hasMore: cursor === null });
      verify(service[method](deepEqual(authToken), "@allen", 5, deepEqual(cursor))).once();
      if (cursor) {
        const reconstructed = capture(service[method]).last()[3];
        expect(reconstructed).toBeInstanceOf(Status);
        expect(reconstructed?.user).toBeInstanceOf(User);
        expect(reconstructed?.equals(item)).toBe(true);
      }
    }
  });

  it.each(["feed", "story"] as const)("%s preserves an empty terminal page", async (operation) => {
    const method = operation === "feed" ? "loadMoreFeedItems" : "loadMoreStoryItems";
    when(service[method](anything(), anything(), anything(), anything())).thenResolve([[], false]);
    expect((await invoke(operation, pageRequest)).json).toEqual({ success: true, statuses: [], hasMore: false });
  });

  it("reconstructs a posted status, preserves content and timestamp zero, and returns success with CORS", async () => {
    when(service.postStatus(deepEqual(authToken), deepEqual(item), requestId)).thenResolve();
    const response = await invoke("post", postRequest);
    expect(response.statusCode).toBe(200);
    expect(response.json).toEqual({ success: true });
    expect(response.headers).toEqual({ "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" });
    verify(service.postStatus(deepEqual(authToken), deepEqual(item), requestId)).once();
    const [token, posted] = capture(service.postStatus).last();
    expect(token).toBeInstanceOf(AuthToken);
    expect(posted).toBeInstanceOf(Status);
    expect(posted.user).toBeInstanceOf(User);
    expect(posted.equals(item)).toBe(true);
    expect(posted.segments).toEqual(item.segments);
  });

  it("accepts base64 API Gateway request bodies", async () => {
    when(service.postStatus(anything(), anything(), anything())).thenResolve();
    expect((await invoke("post", postRequest, true)).statusCode).toBe(200);
    verify(service.postStatus(deepEqual(authToken), deepEqual(item), requestId)).once();
  });

  it.each<[Operation, unknown]>([
    ["feed", "{"], ["story", []], ["post", null],
    ...operations.map(operation => [operation, {}] as [Operation, unknown]),
    ["post", { ...postRequest, authToken: { token: "x", timestamp: "123" } }],
    ["post", { ...postRequest, authToken: { token: " ", timestamp: 123 } }],
    ["feed", { ...pageRequest, userAlias: " " }],
    ...[0, -1, 101, 1.5, "5", Number.MAX_SAFE_INTEGER + 1].map(pageSize => ["story", { ...pageRequest, pageSize }] as [Operation, unknown]),
    ["feed", { ...pageRequest, lastItem: undefined }],
    ["story", { ...pageRequest, lastItem: [] }],
    ["feed", { ...pageRequest, lastItem: { ...Dto.status(item), timestamp: "0" } }],
    ["post", { ...postRequest, requestId: undefined }],
    ["post", { ...postRequest, requestId: "bad!" }],
    ["post", { ...postRequest, newStatus: { ...Dto.status(item), post: "x".repeat(10001) } }],
    ["post", { ...postRequest, newStatus: { ...Dto.status(item), id: "invalid" } }],
    ["post", { ...postRequest, newStatus: undefined }],
    ["post", { ...postRequest, newStatus: { ...Dto.status(item), post: " " } }],
    ["post", { ...postRequest, newStatus: { ...Dto.status(item), post: 42 } }],
    ["post", { ...postRequest, newStatus: { ...Dto.status(item), timestamp: null } }],
    ["post", { ...postRequest, newStatus: { ...Dto.status(item), user: null } }],
    ["post", { ...postRequest, newStatus: { ...Dto.status(item), user: { ...Dto.user(user), alias: "" } } }],
    ["post", { ...postRequest, newStatus: { ...Dto.status(item), user: { ...Dto.user(user), imageUrl: 1 } } }],
  ])("rejects malformed %s requests before service delegation", async (operation, body) => {
    const response = await invoke(operation, body);
    expect(response.statusCode).toBe(400);
    expect(response.json).toEqual({ success: false, message: expect.any(String) });
    expect(response.headers?.["Access-Control-Allow-Origin"]).toBe("*");
    verify(service.loadMoreFeedItems(anything(), anything(), anything(), anything())).never();
    verify(service.loadMoreStoryItems(anything(), anything(), anything(), anything())).never();
    verify(service.postStatus(anything(), anything(), anything())).never();
  });

  it.each(operations)("masks %s service failures and retains error CORS", async (operation) => {
    const error = new Error("private failure");
    when(service.loadMoreFeedItems(anything(), anything(), anything(), anything())).thenReject(error);
    when(service.loadMoreStoryItems(anything(), anything(), anything(), anything())).thenReject(error);
    when(service.postStatus(anything(), anything(), anything())).thenReject(error);
    const response = await invoke(operation, { ...pageRequest, ...postRequest });
    expect(response.statusCode).toBe(500);
    expect(response.json).toEqual({ success: false, message: "Internal server error" });
    expect(response.headers?.["Access-Control-Allow-Origin"]).toBe("*");
  });
});
