// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, Dto, User, UserPageRequest } from "tweeter-shared";
import { deepEqual, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { ClientCommunicator } from "../../src/network/ClientCommunicator";
import { ServerFacade } from "../../src/network/ServerFacade";
import { FollowService } from "../../src/model.service/FollowService";

const authToken = new AuthToken("dummy", 123);
const user = new User("Allen", "Anderson", "@allen", "image");
const selected = new User("Amy", "Ames", "@amy", "other-image");
const userRequest = { authToken: Dto.token(authToken), user: Dto.user(user) };
const pageRequest: UserPageRequest = { authToken: Dto.token(authToken), userAlias: user.alias, pageSize: 5, lastUser: null };

describe("FollowService forwarding", () => {
  let facade: ServerFacade;
  let service: FollowService;
  beforeEach(() => { facade = mock<ServerFacade>(); service = new FollowService(instance(facade)); });

  it.each(["loadMoreFollowers", "loadMoreFollowees"] as const)("%s converts null and last-user cursors to DTOs", async (method) => {
    for (const cursor of [null, selected]) {
      const request = { ...pageRequest, lastUser: cursor ? Dto.user(cursor) : null };
      const result: [User[], boolean] = [[selected], cursor === null];
      when(facade[method](deepEqual(request))).thenResolve(result);
      expect(await service[method](authToken, user.alias, 5, cursor)).toBe(result);
      verify(facade[method](deepEqual(request))).once();
    }
  });

  it("preserves relationship direction and a false follower status", async () => {
    const request = { ...userRequest, selectedUser: Dto.user(selected) };
    when(facade.getIsFollowerStatus(deepEqual(request))).thenResolve(false);
    expect(await service.getIsFollowerStatus(authToken, user, selected)).toBe(false);
    verify(facade.getIsFollowerStatus(deepEqual(request))).once();
  });

  it.each(["getFollowerCount", "getFolloweeCount"] as const)("%s sends a token and user DTO", async (method) => {
    when(facade[method](deepEqual(userRequest))).thenResolve(8);
    expect(await service[method](authToken, user)).toBe(8);
    verify(facade[method](deepEqual(userRequest))).once();
  });

  it.each(["follow", "unfollow"] as const)("%s uses one facade request and preserves tuple order", async (method) => {
    when(facade[method](deepEqual(userRequest))).thenResolve([7, 3]);
    expect(await service[method](authToken, user)).toEqual([7, 3]);
    verify(facade[method](deepEqual(userRequest))).once();
    verify(facade.getFollowerCount(deepEqual(userRequest))).never();
    verify(facade.getFolloweeCount(deepEqual(userRequest))).never();
  });

  it("propagates facade failures", async () => {
    when(facade.follow(deepEqual(userRequest))).thenReject(new Error("offline"));
    await expect(service.follow(authToken, user)).rejects.toThrow("offline");
  });
});

describe("follow API transport", () => {
  const originalFetch = globalThis.fetch;
  const fetchMock = jest.fn();
  let service: FollowService;
  beforeEach(() => {
    globalThis.fetch = fetchMock;
    fetchMock.mockReset();
    service = new FollowService(new ServerFacade("https://example.test/dev/", new ClientCommunicator("https://example.test/dev/")));
  });
  afterAll(() => { globalThis.fetch = originalFetch; });
  function reply(body: unknown, status = 200) {
    fetchMock.mockResolvedValue({ ok: status === 200, status, json: async () => body });
  }
  function expectRequest(route: string, request: unknown) {
    expect(fetchMock).toHaveBeenLastCalledWith(`https://example.test/dev/follow/${route}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(request),
    });
  }

  it.each(["loadMoreFollowers", "loadMoreFollowees"] as const)("%s rehydrates page DTOs and sends the next cursor", async (method) => {
    const route = method === "loadMoreFollowers" ? "followers" : "followees";
    reply({ success: true, users: [Dto.user(selected)], hasMore: true });
    const [users, hasMore] = await service[method](authToken, user.alias, 5, null);
    expect(users[0]).toBeInstanceOf(User);
    expect(users[0].name).toBe("Amy Ames");
    expect(users[0].equals(selected)).toBe(true);
    expect(hasMore).toBe(true);
    expectRequest(route, pageRequest);
    reply({ success: true, users: [], hasMore: false });
    expect(await service[method](authToken, user.alias, 5, users[0])).toEqual([[], false]);
    expectRequest(route, { ...pageRequest, lastUser: Dto.user(selected) });
  });

  it.each([true, false])("retains follower status %s", async (isFollower) => {
    reply({ success: true, isFollower });
    expect(await service.getIsFollowerStatus(authToken, user, selected)).toBe(isFollower);
    expectRequest("is-follower", { ...userRequest, selectedUser: Dto.user(selected) });
  });

  it.each(["getFollowerCount", "getFolloweeCount"] as const)("routes %s correctly and preserves zero", async (method) => {
    reply({ success: true, count: 0 });
    expect(await service[method](authToken, user)).toBe(0);
    expectRequest(method === "getFollowerCount" ? "follower-count" : "followee-count", userRequest);
  });

  it.each(["follow", "unfollow"] as const)("%s returns follower then followee counts through one HTTP request", async (method) => {
    reply({ success: true, followerCount: 7, followeeCount: 3 });
    expect(await service[method](authToken, user)).toEqual([7, 3]);
    expectRequest(method, userRequest);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([400, 401, 403, 404, 409, 500])("propagates HTTP %s errors to callers", async (status) => {
    reply({ success: false, message: "request failed" }, status);
    await expect(service.follow(authToken, user)).rejects.toMatchObject({ message: "request failed", statusCode: status });
  });
});
