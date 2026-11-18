// AI-assisted: see AI-ATTRIBUTION.md
const apiUrl = process.env.TWEETER_API_URL;
if (!apiUrl?.trim()) throw new Error("Set TWEETER_API_URL to the deployed API base URL before running integration tests");
const authToken = { token: "dummy", timestamp: 123 };
const user = { firstName: "Allen", lastName: "Anderson", alias: "@allen", imageUrl: "image" };
const requests: Record<string, unknown> = {
  "/user/register": { alias: "@integration", password: "dummy", firstName: "New", lastName: "User", imageStringBase64: "AQID", imageFileExtension: "png" },
  "/user/login": { alias: "@integration", password: "dummy" },
  "/user/get": { authToken, alias: "@amy" },
  "/user/logout": { authToken },
  "/follow/followers": { authToken, userAlias: "@allen", pageSize: 5, lastUser: null },
  "/follow/followees": { authToken, userAlias: "@allen", pageSize: 5, lastUser: null },
  "/follow/is-follower": { authToken, user, selectedUser: { ...user, alias: "@amy" } },
  "/follow/follower-count": { authToken, user },
  "/follow/followee-count": { authToken, user },
  "/follow/follow": { authToken, user },
  "/follow/unfollow": { authToken, user },
  "/status/feed": { authToken, userAlias: "@allen", pageSize: 5, lastItem: null },
  "/status/story": { authToken, userAlias: "@allen", pageSize: 5, lastItem: null },
  "/status/post": { authToken, newStatus: { post: "HTTP integration test", user, timestamp: 0 } },
};

describe("deployed HTTP validation and CORS (no mocks)", () => {
  it.each(Object.entries(requests))("%s supplies success/error CORS and an OPTIONS preflight", async (path, body) => {
    const url = `${apiUrl!.replace(/\/$/, "")}${path}`;
    const headers = { "Content-Type": "application/json", Origin: "http://localhost:5173" };
    const valid = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
    expect(valid.status).toBe(200);
    expect(valid.headers.get("access-control-allow-origin")).toBe("*");
    expect((await valid.json()).success).toBe(true);
    const invalid = await fetch(url, { method: "POST", headers, body: "{}" });
    expect(invalid.status).toBe(400);
    expect(invalid.headers.get("access-control-allow-origin")).toBe("*");
    expect(await invalid.json()).toEqual({ success: false, message: expect.any(String) });
    const preflight = await fetch(url, {
      method: "OPTIONS", headers: { Origin: "http://localhost:5173", "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type" },
    });
    expect(preflight.status).toBe(200);
    expect(preflight.headers.get("access-control-allow-origin")).toBe("*");
    expect(preflight.headers.get("access-control-allow-methods")).toContain("POST");
    expect(preflight.headers.get("access-control-allow-headers")?.toLowerCase()).toContain("content-type");
  });
});

export {};
