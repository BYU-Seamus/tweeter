// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, Dto, Status, User } from "tweeter-shared";
import { deepEqual, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { ServerFacade } from "../../src/network/ServerFacade";
import { PostIntentStore } from "../../src/model.service/PostIntentStore";
import { StatusService } from "../../src/model.service/StatusService";

const authToken = new AuthToken("dummy", 123);
const user = new User("Allen", "Anderson", "@allen", "image");
const item = new Status("Hello @amy\nhttps://byu.edu", user, 0);
const pageRequest = { authToken: Dto.token(authToken), userAlias: "@allen", pageSize: 5, lastItem: null };
const requestId = "posting-request-0001";
const intents = () => new PostIntentStore(null, () => requestId);
const postRequest = { authToken: Dto.token(authToken), newStatus: Dto.status(item), requestId };

describe("StatusService forwarding", () => {
  let facade: ServerFacade;
  let service: StatusService;
  beforeEach(() => { facade = mock<ServerFacade>(); service = new StatusService(instance(facade), intents()); });

  it.each(["loadMoreFeedItems", "loadMoreStoryItems"] as const)("%s sends DTOs for null and last-status cursors", async (method) => {
    for (const cursor of [null, item]) {
      const request = { ...pageRequest, lastItem: cursor ? Dto.status(cursor) : null };
      const result: [Status[], boolean] = [[item], cursor === null];
      when(facade[method](deepEqual(request))).thenResolve(result);
      expect(await service[method](authToken, "@allen", 5, cursor)).toBe(result);
      verify(facade[method](deepEqual(request))).once();
    }
  });

  it("posts an explicit DTO and preserves the void return", async () => {
    when(facade.postStatus(deepEqual(postRequest))).thenResolve();
    expect(await service.postStatus(authToken, item)).toBeUndefined();
    verify(facade.postStatus(deepEqual(postRequest))).once();
  });

  it("propagates posting failures to the presenter", async () => {
    when(facade.postStatus(deepEqual(postRequest))).thenReject(new Error("offline"));
    await expect(service.postStatus(authToken, item)).rejects.toThrow("offline");
  });
});

describe("status API transport", () => {
  const originalFetch = globalThis.fetch;
  const fetchMock = jest.fn();
  let service: StatusService;
  beforeEach(() => {
    globalThis.fetch = fetchMock;
    fetchMock.mockReset();
    service = new StatusService(new ServerFacade("https://example.test/dev/"), intents());
  });
  afterAll(() => { globalThis.fetch = originalFetch; });
  function reply(body: unknown, status = 200) {
    fetchMock.mockResolvedValue({ ok: status === 200, status, json: async () => body });
  }
  function expectRequest(route: string, request: unknown) {
    expect(fetchMock).toHaveBeenLastCalledWith(`https://example.test/dev/status/${route}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(request),
    });
  }

  it.each(["loadMoreFeedItems", "loadMoreStoryItems"] as const)("%s rebuilds nested domain objects and sends the next status cursor", async (method) => {
    const route = method === "loadMoreFeedItems" ? "feed" : "story";
    reply({ success: true, statuses: [Dto.status(item)], hasMore: true });
    const [items, hasMore] = await service[method](authToken, "@allen", 5, null);
    expect(items[0]).toBeInstanceOf(Status);
    expect(items[0].user).toBeInstanceOf(User);
    expect(items[0].user.name).toBe("Allen Anderson");
    expect(items[0].equals(item)).toBe(true);
    expect(items[0].segments).toEqual(item.segments);
    expect(items[0].formattedDate).toBe(item.formattedDate);
    expect(hasMore).toBe(true);
    expectRequest(route, pageRequest);
    reply({ success: true, statuses: [], hasMore: false });
    expect(await service[method](authToken, "@allen", 5, items[0])).toEqual([[], false]);
    expectRequest(route, { ...pageRequest, lastItem: Dto.status(item) });
  });

  it("posts once without serializing private fields or generated segments", async () => {
    reply({ success: true });
    expect(await service.postStatus(authToken, item)).toBeUndefined();
    expectRequest("post", postRequest);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      authToken: { token: "dummy", timestamp: 123 },
      newStatus: { post: "Hello @amy\nhttps://byu.edu", user: Dto.user(user), timestamp: 0 }, requestId,
    });
  });

  it.each([400, 401, 403, 409, 500, 503])("propagates HTTP %s posting failures", async (status) => {
    reply({ success: false, message: "request failed" }, status);
    await expect(service.postStatus(authToken, item)).rejects.toThrow("request failed");
  });

  it.each(["loadMoreFeedItems", "loadMoreStoryItems"] as const)("propagates %s failures without returning a page", async (method) => {
    reply({ success: false, message: "page failed" }, 500);
    await expect(service[method](authToken, "@allen", 5, null)).rejects.toThrow("page failed");
  });
});
