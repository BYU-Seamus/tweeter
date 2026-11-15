// AI-assisted: see AI-ATTRIBUTION.md
// Usage: node tweeter-server/scripts/smoke-test.mjs https://API_ID.../prod
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { Endpoints } = require("tweeter-shared");
const baseUrl = process.argv[2];
assert(baseUrl, "Supply the deployed stage URL");
const authToken = { token: "m3-smoke-session", timestamp: 1 };
const user = { firstName: "Allen", lastName: "Anderson", alias: "@allen", imageUrl: "https://example.test/image.png" };
const credentials = { firstName: "Smoke", lastName: "Test", alias: "@smoke", password: "dummy", imageStringBase64: "aQ==", imageFileExtension: "png" };
const page = { authToken, userAlias: "@allen", pageSize: 3, lastItem: null };
let passed = 0;
for (const [feature, path] of Object.entries(Endpoints)) {
  const request = feature === "login" || feature === "register" ? credentials : feature === "postStatus" ? { authToken, status: { post: "Milestone 3 smoke test", user, timestamp: 1 } } : { ...page, followerAlias: "@amy" };
  const response = await fetch(baseUrl + path, { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://localhost:5173" }, body: JSON.stringify(request) });
  const body = await response.json();
  assert.equal(response.status, 200, feature + ": " + JSON.stringify(body));
  assert.equal(body.success, true, feature);
  assert.equal(response.headers.get("access-control-allow-origin"), "*", feature + " CORS");
  if (["followers", "followees", "feed", "story"].includes(feature)) { assert.equal(body.items.length, 3); assert.equal(body.hasMore, true); }
  if (["login", "register"].includes(feature)) { assert.equal(body.user.alias, "@allen"); assert(body.authToken.token.length > 0); }
  if (["followerCount", "followeeCount"].includes(feature)) { assert(Number.isInteger(body.count) && body.count >= 1 && body.count <= 10); }
  if (feature === "isFollower") { assert.equal(typeof body.isFollower, "boolean"); }
  if (["follow", "unfollow"].includes(feature)) { assert(body.followerCount > 0 && body.followeeCount > 0); }
  if (feature === "getUser") { assert.equal(body.user.alias, "@allen"); }
  const preflight = await fetch(baseUrl + path, { method: "OPTIONS", headers: { Origin: "http://localhost:5173", "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type" } });
  assert.equal(preflight.status, 200, feature + " preflight");
  assert.equal(preflight.headers.get("access-control-allow-origin"), "*");
  const invalid = await fetch(baseUrl + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  assert.equal(invalid.status, 400, feature + " invalid request");
  assert.equal(invalid.headers.get("access-control-allow-origin"), "*");
  assert.equal((await invalid.json()).success, false);
  console.log("PASS", feature, "success, preflight, invalid input");
  passed++;
  // Stay below the small development-stage throttle.
  await new Promise(resolve => setTimeout(resolve, 800));
}
console.log(`${passed}/14 features passed`);
