// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, Status, User } from "tweeter-shared";
import { PostIntentStore } from "../../src/model.service/PostIntentStore";
import { StatusService } from "../../src/model.service/StatusService";
import { ServerFacade } from "../../src/network/ServerFacade";

describe("posting intent recovery", () => {
  beforeEach(() => sessionStorage.clear());
  it("keeps an intent across service/tab reloads and distinguishes authors and new successful posts", () => {
    const first = new PostIntentStore(sessionStorage, () => "first-request-0001");
    const request = first.begin("@a", "Hello");
    const reloaded = new PostIntentStore(sessionStorage, () => "second-request-0002");
    expect(reloaded.begin("@a", "Hello")).toEqual(request);
    expect(reloaded.begin("@b", "Hello").requestId).toBe("second-request-0002");
    reloaded.complete("@a", request.requestId);
    expect(reloaded.begin("@a", "Hello").requestId).toBe("second-request-0002");
  });

  it("keeps retry identity in memory if quota/storage writes fail", () => {
    const storage = { getItem: () => "[]", setItem: () => { throw new Error("quota"); } };
    const makeId = jest.fn().mockReturnValueOnce("first-request-0001").mockReturnValue("second-request-0002");
    const store = new PostIntentStore(storage, makeId);
    expect(store.begin("@a", "Hello").requestId).toBe("first-request-0001");
    expect(store.begin("@a", "Hello").requestId).toBe("first-request-0001");
    expect(makeId).toHaveBeenCalledTimes(1);
  });

  it("resends the same request ID after a network failure even when the presenter creates a new Status", async () => {
    const originalFetch = globalThis.fetch;
    const fetchMock = jest.fn().mockRejectedValueOnce(new Error("response lost"))
      .mockResolvedValue({ ok: true, status: 200, json: async () => ({ success: true }) });
    globalThis.fetch = fetchMock;
    try {
      const author = new User("A", "User", "@a", "photo"), token = new AuthToken("bearer", 0);
      const first = new StatusService(new ServerFacade("https://example.test"), new PostIntentStore(sessionStorage, () => "first-request-0001"));
      await expect(first.postStatus(token, new Status("Hello", author, 1))).rejects.toThrow("response lost");
      const reloaded = new StatusService(new ServerFacade("https://example.test"), new PostIntentStore(sessionStorage, () => "second-request-0002"));
      await reloaded.postStatus(token, new Status("Hello", author, 2));
      const requests = fetchMock.mock.calls.map(call => JSON.parse(call[1].body));
      expect(requests.map(request => request.requestId)).toEqual(["first-request-0001", "first-request-0001"]);
      expect(JSON.stringify(sessionStorage)).not.toContain("bearer");
      await reloaded.postStatus(token, new Status("Hello", author, 3));
      expect(JSON.parse(fetchMock.mock.calls[2][1].body).requestId).toBe("second-request-0002");
    } finally { globalThis.fetch = originalFetch; }
  });
});
