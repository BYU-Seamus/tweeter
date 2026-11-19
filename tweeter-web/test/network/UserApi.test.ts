// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, User } from "tweeter-shared";
import { ApiError, ClientCommunicator } from "../../src/network/ClientCommunicator";
import { ServerFacade } from "../../src/network/ServerFacade";
import { UserService } from "../../src/model.service/UserService";

describe("user API client", () => {
  const originalFetch = globalThis.fetch;
  const fetchMock = jest.fn();
  beforeEach(() => { globalThis.fetch = fetchMock; fetchMock.mockReset(); });
  afterAll(() => { globalThis.fetch = originalFetch; });
  const reply = (body: unknown, status = 200) => fetchMock.mockResolvedValue({ ok: status === 200, status, json: async () => body });
  const session = { success: true, user: { firstName: "Allen", lastName: "Anderson", alias: "@allen", imageUrl: "image" }, authToken: { token: "dummy", timestamp: 123 } };
  test("login rehydrates domain objects and sends JSON", async () => {
    reply(session);
    const [user, token] = await new ServerFacade("https://example.test/dev/").login({ alias: "@a", password: "p" });
    expect(user).toBeInstanceOf(User);
    expect(user.name).toBe("Allen Anderson");
    expect(token).toBeInstanceOf(AuthToken);
    expect(fetchMock).toHaveBeenCalledWith("https://example.test/dev/user/login", expect.objectContaining({ method: "POST", body: JSON.stringify({ alias: "@a", password: "p" }) }));
  });
  test("registration encodes image bytes through the service", async () => {
    reply(session);
    await new UserService(new ServerFacade("https://example.test")).register("A", "B", "@a", "p", new Uint8Array([1, 2, 3]), "png");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ firstName: "A", lastName: "B", alias: "@a", password: "p", imageStringBase64: "AQID", imageFileExtension: "png" });
  });
  test("lookup retains null and logout sends the token DTO", async () => {
    const service = new UserService(new ServerFacade("https://example.test"));
    const token = new AuthToken("dummy", 123);
    reply({ success: true, user: null });
    expect(await service.getUser(token, "@missing")).toBeNull();
    reply({ success: true });
    await service.logout(token);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ authToken: { token: "dummy", timestamp: 123 } });
  });
  test("reports HTTP, application, malformed JSON, and network failures", async () => {
    const client = new ClientCommunicator("https://example.test");
    reply({ success: false, message: "alias is required" }, 400);
    await expect(client.doPost({}, "/user/login")).rejects.toThrow("alias is required");
    reply({ success: false, message: "failed" });
    await expect(client.doPost({}, "/user/login")).rejects.toThrow("failed");
    fetchMock.mockResolvedValue({ ok: false, status: 502, json: async () => { throw new Error(); } });
    await expect(client.doPost({}, "/user/login")).rejects.toThrow("invalid response (502)");
    fetchMock.mockRejectedValue(new Error("offline"));
    await expect(client.doPost({}, "/user/login")).rejects.toThrow("offline");
    await expect(new ClientCommunicator().doPost({}, "/user/login")).rejects.toThrow("VITE_API_URL");
  });
});

// Preserve actionable server messages and status for presenters or future session handling.
describe("account API failures", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => { globalThis.fetch = originalFetch; });
  it.each([400, 401, 403, 409, 500])("retains an HTTP %s and the server message", async status => {
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: false, status,
      json: async () => ({ success: false, message: "Actionable account failure" }) });
    const result = new ClientCommunicator("https://example.test").doPost({}, "/user/login");
    await expect(result).rejects.toBeInstanceOf(ApiError);
    await expect(result).rejects.toMatchObject({ statusCode: status, message: "Actionable account failure" });
  });
});
