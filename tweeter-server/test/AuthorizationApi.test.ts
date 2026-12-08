// AI-assisted: see AI-ATTRIBUTION.md
import { createHash } from "node:crypto";
import { APIGatewayProxyEvent, Context } from "aws-lambda";
import { anything, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { DAOFactory } from "../src/dao/DAOFactory";
import { SessionDAO } from "../src/dao/SessionDAO";
import { StoryDAO } from "../src/dao/StoryDAO";
import { FeedDAO } from "../src/dao/FeedDAO";
import { FollowDAO } from "../src/dao/FollowDAO";
import { UserDAO } from "../src/dao/UserDAO";
import { ConflictError, InvalidStorageInputError, StorageError } from "../src/dao/Errors";
import { createServices } from "../src/handler/Services";
import { userHandler } from "../src/handler/UserHandler";
import { followHandler } from "../src/handler/FollowHandler";
import { statusHandler } from "../src/handler/StatusHandler";
import { ServiceError } from "../src/service/ServiceError";
import { apiHandler } from "../src/handler/ApiHandler";

const profile = { alias: "@alice", firstName: "Alice", lastName: "User", imageUrl: "real-photo" };
const other = { ...profile, alias: "@bob" };
const authToken = { token: "opaque-bearer-token", timestamp: -999 };
const tokenDigest = createHash("sha256").update(authToken.token).digest("hex");
const status = { post: "Hello", user: profile, timestamp: 0 };
const page = { userAlias: profile.alias, pageSize: 5, lastUser: null, lastItem: null };

describe("authorization through real services and handlers", () => {
  let sessions: SessionDAO, users: UserDAO, follows: FollowDAO, services: ReturnType<typeof createServices>;
  beforeEach(() => {
    const factory = mock<DAOFactory>(); sessions = mock<SessionDAO>(); users = mock<UserDAO>();
    follows = mock<FollowDAO>();
    const stories = mock<StoryDAO>(), feeds = mock<FeedDAO>();
    when(factory.stories()).thenReturn(instance(stories)); when(factory.feeds()).thenReturn(instance(feeds));
    when(stories.beginPost(anything(), anything(), anything())).thenCall(async posting => {
      when(stories.getPost(profile.alias, posting.requestId)).thenResolve(posting);
    });
    when(stories.page(anything(), anything())).thenResolve({ items: [], cursor: null });
    when(feeds.page(anything(), anything())).thenResolve({ items: [], cursor: null });
    when(factory.follows()).thenReturn(instance(follows));
    when(follows.followers(anything(), anything())).thenResolve({ items: [], cursor: null });
    when(follows.followees(anything(), anything())).thenResolve({ items: [], cursor: null });
    when(factory.sessions()).thenReturn(instance(sessions)); when(factory.users()).thenReturn(instance(users));
    when(sessions.get(tokenDigest)).thenResolve({ tokenDigest, alias: profile.alias, lastActivity: 900, expiresAt: 2000 });
    when(sessions.refresh(anything(), anything(), anything())).thenResolve(true);
    when(users.get(anything())).thenResolve({ profile, passwordHash: "server-only", followerCount: 0, followeeCount: 0 });
    services = createServices(instance(factory), () => 1000);
  });

  const routes = ["get", "logout", "followers", "followees", "is-follower", "follower-count", "followee-count", "follow", "unfollow", "feed", "story", "post"] as const;
  type Route = typeof routes[number];
  async function invoke(route: Route, fields: Record<string, unknown> = {}) {
    const handler = route === "get" || route === "logout" ? userHandler(route, services.user) :
      route === "feed" || route === "story" || route === "post" ? statusHandler(route, services.status) : followHandler(route, services.follow);
    const result = await handler({ body: JSON.stringify({ authToken, ...page, alias: "@bob", user: route === "follow" || route === "unfollow" ? other : profile,
      selectedUser: other, newStatus: status, requestId: "posting-request-0001", ...fields }), isBase64Encoded: false } as APIGatewayProxyEvent, {} as Context, () => {});
    if (!result) throw new Error("Expected proxy response");
    return { ...result, json: JSON.parse(result.body) };
  }

  it.each(routes)("rejects an unknown token on %s", async route => {
    when(sessions.get(tokenDigest)).thenResolve(null);
    const result = await invoke(route);
    expect(result.statusCode).toBe(401);
    expect(result.json).toEqual({ success: false, message: expect.stringContaining("Please log in") });
    expect(result.headers?.["Access-Control-Allow-Origin"]).toBe("*");
    verify(sessions.refresh(anything(), anything(), anything())).never();
    verify(users.get(anything())).never();
  });

  it.each(routes)("rejects an expired token on %s even when TTL has not deleted it", async route => {
    when(sessions.get(tokenDigest)).thenResolve({ tokenDigest, alias: profile.alias, lastActivity: 0, expiresAt: 1000 });
    expect((await invoke(route)).statusCode).toBe(401);
    verify(sessions.refresh(anything(), anything(), anything())).never();
    verify(sessions.delete(anything())).never();
  });

  it.each(routes)("accepts a valid session on %s and refreshes exactly once (except logout)", async route => {
    const result = await invoke(route);
    expect(result.statusCode).toBe(200);
    if (route === "logout") {
      verify(sessions.delete(tokenDigest)).once();
      verify(sessions.refresh(anything(), anything(), anything())).never();
    } else verify(sessions.refresh(tokenDigest, 1000, 1000 + 30 * 60_000)).once();
    expect(JSON.stringify(result.json)).not.toContain("passwordHash");
    expect(JSON.stringify(result.json)).not.toContain("tokenDigest");
  });

  it.each<[Route, Record<string, unknown>]>([
    ["feed", { userAlias: "@bob" }],
    ["post", { newStatus: { ...status, user: other } }],
    ["is-follower", { user: other }]
  ])("rejects a forged identity on %s", async (route, fields) => {
    const result = await invoke(route, fields);
    expect(result.statusCode).toBe(403);
    expect(result.json.success).toBe(false);
    expect(result.headers?.["Access-Control-Allow-Origin"]).toBe("*");
  });

  it.each(["follow", "unfollow"] as const)("%s returns real conflict and missing-user errors with JSON/CORS", async route => {
    when(follows.follow(anything())).thenReject(new ConflictError("private details"));
    when(follows.unfollow(anything(), anything())).thenReject(new ConflictError("private details"));
    let response = await invoke(route);
    expect(response.statusCode).toBe(409);
    expect(response.json.message).toContain("Refresh");
    expect(response.body).not.toContain("private details");
    expect(response.headers?.["Access-Control-Allow-Origin"]).toBe("*");
    when(users.get("@bob")).thenResolve(null);
    response = await invoke(route);
    expect(response.statusCode).toBe(404);
    expect(response.json).toEqual({ success: false, message: "User not found." });
    expect(response.headers?.["Content-Type"]).toBe("application/json");
  });

  it("masks a failed follow transaction and does not undo or retry it", async () => {
    when(follows.follow(anything())).thenReject(new StorageError("private details"));
    const response = await invoke("follow");
    expect(response.statusCode).toBe(500);
    expect(response.json).toEqual({ success: false, message: "Internal server error" });
    verify(follows.follow(anything())).once();
    verify(follows.unfollow(anything(), anything())).never();
  });

  it("keeps authenticated profile and story reads available for other users", async () => {
    const result = await invoke("get");
    expect(result.json).toEqual({ success: true, user: profile });
    verify(users.get("@bob")).once();
    expect((await invoke("story", { userAlias: "@bob" })).statusCode).toBe(200);
  });

  it("rejects a token deleted between validation and refresh", async () => {
    when(sessions.refresh(anything(), anything(), anything())).thenResolve(false);
    expect((await invoke("post")).statusCode).toBe(401);
    verify(sessions.create(anything())).never();
  });
});

describe("expected API errors", () => {
  it.each([
    [new ServiceError(401, "Invalid alias or password."), 401, "Invalid alias or password."],
    [new ServiceError(403, "Not permitted"), 403, "Not permitted"],
    [new ServiceError(409, "Alias already registered"), 409, "Alias already registered"],
    [new InvalidStorageInputError("Invalid image signature"), 400, "Invalid image signature"],
    [new ConflictError("private AWS details"), 409, "The requested change conflicts with stored data."],
    [new Error("private AWS details"), 500, "Internal server error"]
  ] as const)("translates %s and retains JSON/CORS", async (error, statusCode, message) => {
    const result = await apiHandler(async () => { throw error; })({ body: "{}" } as APIGatewayProxyEvent, {} as Context, () => {});
    if (!result) throw new Error("Expected proxy response");
    expect(result.statusCode).toBe(statusCode);
    expect(JSON.parse(result.body)).toEqual({ success: false, message });
    expect(result.headers).toEqual({ "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" });
  });
});
