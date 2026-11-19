// AI-assisted: see AI-ATTRIBUTION.md
import { APIGatewayProxyEvent, Context } from "aws-lambda";
import { AuthToken, Dto, RegisterRequest, User } from "tweeter-shared";
import { anything, deepEqual, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { userHandler } from "../src/handler/UserHandler";
import { UserService } from "../src/service/UserService";

type Operation = Parameters<typeof userHandler>[0];

describe("UserHandler", () => {
  let service: UserService;
  const user = new User("Allen", "Anderson", "@allen", "image");
  const authToken = new AuthToken("dummy", 123);
  const registration: RegisterRequest = {
    alias: "@new", password: "password", firstName: "New", lastName: "User",
    imageStringBase64: "AQID", imageFileExtension: "png",
  };

  beforeEach(() => { service = mock<UserService>(); });

  async function invoke(operation: Operation, body: unknown, base64 = false) {
    const serialized = typeof body === "string" ? body : JSON.stringify(body);
    const event = {
      body: base64 ? Buffer.from(serialized).toString("base64") : serialized,
      isBase64Encoded: base64,
    } as APIGatewayProxyEvent;
    const result = await userHandler(operation, instance(service))(event, {} as Context, () => {});
    if (!result) throw new Error("Expected a proxy response");
    return { ...result, json: JSON.parse(result.body) };
  }

  it("passes login credentials to the service and returns session DTOs", async () => {
    when(service.login("@new", "password")).thenResolve([user, authToken]);
    const response = await invoke("login", { alias: "@new", password: "password" });
    verify(service.login("@new", "password")).once();
    expect(response.statusCode).toBe(200);
    expect(response.json).toEqual({ success: true, user: Dto.user(user), authToken: Dto.token(authToken) });
    expect(response.headers).toEqual({ "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" });
  });

  it("passes all registration fields to the service", async () => {
    when(service.register(deepEqual(registration))).thenResolve([user, authToken]);
    const response = await invoke("register", registration);
    verify(service.register(deepEqual(registration))).once();
    verify(service.login(anything(), anything())).never();
    expect(response.statusCode).toBe(200);
    expect(response.json).toEqual({ success: true, user: Dto.user(user), authToken: Dto.token(authToken) });
  });

  it.each([user, null])("returns the lookup result, including null: %s", async (found) => {
    when(service.getUser(deepEqual(authToken), "@target")).thenResolve(found);
    const response = await invoke("get", { authToken: Dto.token(authToken), alias: "@target" });
    verify(service.getUser(deepEqual(authToken), "@target")).once();
    expect(response.statusCode).toBe(200);
    expect(response.json).toEqual({ success: true, user: found ? Dto.user(found) : null });
  });

  it("passes a reconstructed token to logout and returns success", async () => {
    when(service.logout(deepEqual(authToken))).thenResolve();
    const response = await invoke("logout", { authToken: Dto.token(authToken) });
    verify(service.logout(deepEqual(authToken))).once();
    expect(response.statusCode).toBe(200);
    expect(response.json).toEqual({ success: true });
  });

  it("decodes base64 API Gateway request bodies", async () => {
    when(service.login("@new", "password")).thenResolve([user, authToken]);
    const response = await invoke("login", { alias: "@new", password: "password" }, true);
    expect(response.statusCode).toBe(200);
    verify(service.login("@new", "password")).once();
  });

  it.each<[Operation, unknown, string]>([
    ["login", "{", "Request body must be a JSON object"],
    ["login", [], "Request body must be a JSON object"],
    ["login", { alias: "", password: "x" }, "alias is required"],
    ["get", { alias: "@amy" }, "authToken is required"],
    ["logout", { authToken: { token: "x", timestamp: "invalid" } }, "Invalid authToken timestamp"],
    ["register", { alias: "@a", password: "p" }, "firstName is required"],
    ["register", { ...registration, imageStringBase64: "%%%" }, "Invalid base64 image"],
  ])("rejects invalid %s requests without calling the service", async (operation, body, message) => {
    const response = await invoke(operation, body);
    expect(response.statusCode).toBe(400);
    expect(response.json).toEqual({ success: false, message });
    expect(response.headers?.["Access-Control-Allow-Origin"]).toBe("*");
    verify(service.login(anything(), anything())).never();
    verify(service.register(anything())).never();
    verify(service.getUser(anything(), anything())).never();
    verify(service.logout(anything())).never();
  });

  it("rejects oversized encoded images before validation or service delegation", async () => {
    const response = await invoke("register", { ...registration, imageStringBase64: "A".repeat(4 * Math.ceil(2 * 1024 * 1024 / 3) + 4) });
    expect(response.statusCode).toBe(400);
    expect(response.json.message).toContain("2 MiB");
    verify(service.register(anything())).never();
  });

  it("returns a generic 500 with CORS when the service rejects", async () => {
    when(service.login("@a", "p")).thenReject(new Error("secret"));
    const response = await invoke("login", { alias: "@a", password: "p" });
    verify(service.login("@a", "p")).once();
    expect(response.statusCode).toBe(500);
    expect(response.json).toEqual({ success: false, message: "Internal server error" });
    expect(response.headers?.["Access-Control-Allow-Origin"]).toBe("*");
  });
});
