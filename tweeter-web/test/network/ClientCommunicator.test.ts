// AI-assisted: see AI-ATTRIBUTION.md
import { ClientCommunicator } from "../../src/network/ClientCommunicator";

const originalFetch = globalThis.fetch;
const communicator = new ClientCommunicator("https://example.test/prod/");
afterEach(() => { globalThis.fetch = originalFetch; jest.useRealTimers(); });

describe("ClientCommunicator", () => {
  it("posts JSON and removes a trailing slash from the base URL", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true }) });
    await expect(communicator.doPost({ alias: "@allen" }, "/user/get")).resolves.toEqual({ success: true });
    expect(globalThis.fetch).toHaveBeenCalledWith("https://example.test/prod/user/get", expect.objectContaining({ method: "POST", body: '{"alias":"@allen"}', headers: { "Content-Type": "application/json" } }));
  });
  it.each([400, 500])("reports an HTTP %i error", async status => {
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: false, status, json: async () => ({ success: false, message: "Invalid request" }) });
    await expect(communicator.doPost({}, "/test")).rejects.toThrow("Invalid request");
  });
  it("rejects a logical failure even with HTTP 200", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ success: false, message: "Operation failed" }) });
    await expect(communicator.doPost({}, "/test")).rejects.toThrow("Operation failed");
  });
  it("rejects an unexpected response envelope", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ unexpected: true }) });
    await expect(communicator.doPost({}, "/test")).rejects.toThrow("invalid response");
  });
  it("reports transport errors", async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new Error("Network unavailable"));
    await expect(communicator.doPost({}, "/test")).rejects.toThrow("Network unavailable");
  });
  it("fails clearly when the server URL is missing", async () => {
    await expect(new ClientCommunicator("").doPost({}, "/test")).rejects.toThrow("VITE_SERVER_URL");
  });
  it("aborts a request after 15 seconds", async () => {
    jest.useFakeTimers();
    globalThis.fetch = jest.fn().mockImplementation((_url, init) => new Promise((_resolve, reject) => {
      init.signal.addEventListener("abort", () => reject(Object.assign(new Error("Aborted"), { name: "AbortError" })));
    }));
    const pending = expect(communicator.doPost({}, "/test")).rejects.toThrow("timed out");
    await jest.advanceTimersByTimeAsync(15000);
    await pending;
  });
});
