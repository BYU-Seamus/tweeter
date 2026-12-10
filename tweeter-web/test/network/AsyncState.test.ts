// AI-assisted: see AI-ATTRIBUTION.md
import { Status, User } from "tweeter-shared";
import { collectTimeline, waitForState } from "../../integration/AsyncState";

const user = new User("Test", "User", "@test", "image");
const item = (id: string) => new Status("text", user, 1000, id);

describe("bounded asynchronous state checks", () => {
  afterEach(() => jest.useRealTimers());
  it("waits through partial state and accepts complete state", async () => {
    jest.useFakeTimers();
    const read = jest.fn().mockResolvedValueOnce(["one"]).mockResolvedValue(["one", "two"]);
    const result = waitForState<string[]>(read, values => values.length === 2, 5000);
    await jest.advanceTimersByTimeAsync(1000);
    await expect(result).resolves.toEqual(["one", "two"]);
    expect(read).toHaveBeenCalledTimes(2);
  });
  it("fails a missing state at the deadline without starting another read", async () => {
    jest.useFakeTimers();
    const read = jest.fn().mockResolvedValue(false);
    const result = expect(waitForState(read, Boolean, 2000)).rejects.toThrow("Timed out");
    await jest.advanceTimersByTimeAsync(2000);
    await result;
    expect(read).toHaveBeenCalledTimes(2);
  });
  it("also bounds an unresponsive read", async () => {
    jest.useFakeTimers();
    const result = expect(waitForState(() => new Promise(() => {}), Boolean, 2000)).rejects.toThrow("Timed out");
    await jest.advanceTimersByTimeAsync(2000);
    await result;
  });
  it("surfaces unexpected HTTP failures immediately", async () => {
    const failure = new Error("HTTP 403");
    await expect(waitForState(() => Promise.reject(failure), Boolean)).rejects.toBe(failure);
  });
});

describe("exact timeline paging", () => {
  it("uses the last exact ID and permits an empty terminal page", async () => {
    const first = item("1000#b"), second = item("1000#a");
    const load = jest.fn().mockResolvedValueOnce([[first, second], true]).mockResolvedValue([[], false]);
    await expect(collectTimeline(load, 2)).resolves.toEqual([first, second]);
    expect(load.mock.calls).toEqual([[null], [second]]);
  });
  it.each([
    [[item("1000#a"), item("1000#a")], false],
    [[item("1000#a"), item("1000#b")], false],
    [[new Status("text", user, 1000)], false],
    [[], true],
  ])("rejects missing, repeated, unordered IDs and empty continuing pages", async (items, more) => {
    await expect(collectTimeline(async () => [items as Status[], more as boolean], 2)).rejects.toThrow();
  });
  it("rejects a duplicate across page boundaries", async () => {
    const load = jest.fn().mockResolvedValue([[item("1000#a")], true]);
    await expect(collectTimeline(load, 1)).rejects.toThrow("strictly descending");
  });
});
