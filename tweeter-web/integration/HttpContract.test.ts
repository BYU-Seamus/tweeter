// AI-assisted: see AI-ATTRIBUTION.md
import { randomUUID } from "node:crypto";
import { Dto } from "tweeter-shared";
import { Account, apiUrl, auth, facade, http, password, png, register, selected } from "./LiveFixture";

let actor: Account, target: Account;
beforeAll(async () => { actor = await register("http-actor"); target = await register("http-target"); }, 120_000);
const paths = ["/user/register", "/user/login", "/user/get", "/user/logout", "/follow/followers", "/follow/followees", "/follow/is-follower", "/follow/follower-count", "/follow/followee-count", "/follow/follow", "/follow/unfollow", "/status/feed", "/status/story", "/status/post"];
describe("deployed persistent HTTP validation and CORS (no mocks)", () => {
  it.each(paths)("%s supplies malformed-request CORS and OPTIONS", async path => {
    const invalid = await http(path, {});
    expect(invalid.status).toBe(400); expect(invalid.headers.get("access-control-allow-origin")).toBe("*");
    expect(invalid.headers.get("content-type")).toContain("application/json");
    expect(invalid.body).toEqual({ success: false, message: expect.any(String) });
    const preflight = await fetch(`${apiUrl}${path}`, { method: "OPTIONS", headers: { Origin: "http://localhost:5173", "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type" } });
    expect(preflight.status).toBe(200); expect(preflight.headers.get("access-control-allow-origin")).toBe("*");
    expect(preflight.headers.get("access-control-allow-methods")).toContain("POST");
    expect(preflight.headers.get("access-control-allow-headers")?.toLowerCase()).toContain("content-type");
  });
  it("provides success JSON/CORS on every real feature route", async () => {
    const [loginUser, loginToken] = await facade.login({ alias: actor.user.alias, password });
    const requests: Record<string, unknown> = {
      "/user/register": { alias: `${actor.user.alias}-extra`, password, firstName: "HTTP", lastName: "Extra", imageStringBase64: png, imageFileExtension: "png" },
      "/user/login": { alias: actor.user.alias, password }, "/user/get": { ...auth(actor), alias: actor.user.alias },
      "/follow/followers": { ...auth(actor), userAlias: target.user.alias, pageSize: 5, lastUser: null },
      "/follow/followees": { ...auth(actor), userAlias: actor.user.alias, pageSize: 5, lastUser: null },
      "/follow/is-follower": { ...selected(actor, actor.user), selectedUser: Dto.user(target.user) },
      "/follow/follower-count": selected(actor, target.user), "/follow/followee-count": selected(actor, target.user),
      "/follow/follow": selected(actor, target.user), "/follow/unfollow": selected(actor, target.user),
      "/status/feed": { ...auth(actor), userAlias: actor.user.alias, pageSize: 5, lastItem: null },
      "/status/story": { ...auth(actor), userAlias: actor.user.alias, pageSize: 5, lastItem: null },
      "/status/post": { ...auth(actor), newStatus: { post: "Scoped HTTP post", user: Dto.user(actor.user), timestamp: 0 }, requestId: randomUUID() },
      "/user/logout": { authToken: Dto.token(loginToken) },
    };
    expect(loginUser.alias).toBe(actor.user.alias);
    for (const [path, body] of Object.entries(requests)) {
      const response = await http(path, body);
      expect({ path, status: response.status }).toEqual({ path, status: 200 });
      expect(response.headers.get("access-control-allow-origin")).toBe("*");
      expect(response.body.success).toBe(true);
      if (response.body.authToken) await facade.logout({ authToken: response.body.authToken });
    }
  }, 120_000);
  it("returns actionable 401/403/404/409 errors with JSON/CORS", async () => {
    const cases: [string, unknown, number][] = [
      ["/user/get", { authToken: { token: "invalid-token", timestamp: 0 }, alias: actor.user.alias }, 401],
      ["/status/feed", { ...auth(actor), userAlias: target.user.alias, pageSize: 5, lastItem: null }, 403],
      ["/follow/follower-count", { ...auth(actor), user: { ...Dto.user(target.user), alias: `${target.user.alias}-missing` } }, 404],
      ["/follow/unfollow", selected(actor, target.user), 409],
    ];
    for (const [path, body, status] of cases) {
      const response = await http(path, body); expect(response.status).toBe(status);
      expect(response.headers.get("access-control-allow-origin")).toBe("*");
      expect(response.body).toEqual({ success: false, message: expect.any(String) });
    }
  });
  it("bounds encoded images and post sizes before processing", async () => {
    const image = await http("/user/register", { alias: `${actor.user.alias}-large`, password, firstName: "Large", lastName: "Image", imageStringBase64: "A".repeat(4 * Math.ceil(2 * 1024 * 1024 / 3) + 4), imageFileExtension: "png" });
    expect(image.status).toBe(400); expect(image.body.message).toContain("2 MiB");
    const post = await http("/status/post", { ...auth(actor), newStatus: { post: "x".repeat(10001), user: Dto.user(actor.user), timestamp: 0 }, requestId: randomUUID() });
    expect(post.status).toBe(400);
  });
});
afterAll(async () => { if (actor) await facade.logout(auth(actor)); if (target) await facade.logout(auth(target)); });
