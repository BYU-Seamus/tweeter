const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Dto, User, Status, AuthToken } = require("tweeter-shared");
const { userHandler } = require("../dist/handler/UserHandler");
const invoke = async (operation, body, service) => {
  const result = await userHandler(operation, service)({ body: typeof body === "string" ? body : JSON.stringify(body) }, {}, () => {});
  return { ...result, json: JSON.parse(result.body) };
};
const authToken = { token: "dummy", timestamp: 123 };
test("DTO JSON round trips retain domain behavior and storage format", () => {
  const user = new User("A", "B", "@a", "image");
  const status = new Status("Hi @b https://byu.edu", user, 123);
  const dto = JSON.parse(JSON.stringify(Dto.status(status)));
  const restored = Dto.toStatus(dto);
  assert.ok(restored.equals(status));
  assert.ok(restored.user instanceof User);
  assert.ok(restored.segments.length > 1);
  assert.ok(User.fromJson(user.toJson()).equals(user));
  assert.equal(Dto.toToken(Dto.token(new AuthToken("abc", 123))).token, "abc");
});
test("login and register return the expected dummy session", async () => {
  for (const operation of ["login", "register"]) {
    const response = await invoke(operation, { alias: "@new", password: "password", firstName: "New", lastName: "User", imageStringBase64: "AQID", imageFileExtension: "png" });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json.user.alias, "@allen");
    assert.equal(response.json.user.firstName, "Allen");
    assert.ok(response.json.authToken.token.length);
    assert.equal(typeof response.json.authToken.timestamp, "number");
  }
});
test("lookup preserves null and logout succeeds", async () => {
  assert.equal((await invoke("get", { authToken, alias: "@amy" })).json.user.alias, "@amy");
  assert.equal((await invoke("get", { authToken, alias: "@missing" })).json.user, null);
  assert.equal((await invoke("logout", { authToken })).json.success, true);
});
test("malformed requests return 400 with CORS", async () => {
  for (const [operation, body] of [["login", "{"], ["login", []], ["login", { alias: "", password: "x" }], ["get", { alias: "@amy" }], ["logout", { authToken: { token: "x", timestamp: "invalid" } }], ["register", { alias: "@a", password: "p" }]]) {
    const result = await invoke(operation, body);
    assert.equal(result.statusCode, 400);
    assert.equal(result.headers["Access-Control-Allow-Origin"], "*");
  }
});
test("unexpected service errors return a generic 500 with CORS", async () => {
  const result = await invoke("login", { alias: "@a", password: "p" }, { login() { throw new Error("secret"); } });
  assert.equal(result.statusCode, 500);
  assert.equal(result.headers["Access-Control-Allow-Origin"], "*");
  assert.equal(result.json.message, "Internal server error");
});
