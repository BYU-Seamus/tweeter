// AI-assisted: see AI-ATTRIBUTION.md
import { drainWorkQueues } from "../../scripts/load-fixture/DrainQueues";
const empty = { visible: 0, inFlight: 0, delayed: 0 };

it("waits for two consecutive empty snapshots including in-flight and delayed work", async () => {
  const read = jest.fn().mockResolvedValueOnce([empty]).mockResolvedValueOnce([{ ...empty, inFlight: 1 }])
    .mockResolvedValueOnce([{ ...empty, delayed: 1 }]).mockResolvedValue([empty, empty]);
  await expect(drainWorkQueues(read, { pauseMs: 0 })).resolves.toMatchObject({ states: [empty, empty] });
  expect(read).toHaveBeenCalledTimes(5);
});
it("does not treat missing attributes as an empty queue", async () => {
  await expect(drainWorkQueues(async () => [{ ...empty, visible: NaN }])).rejects.toThrow("Missing or invalid");
});
it("fails boundedly if work does not drain", async () => {
  let time = 0;
  await expect(drainWorkQueues(async () => { time = 100; return [{ ...empty, visible: 1 }]; },
    { now: () => time, timeoutMs: 100 })).rejects.toThrow("did not drain");
});
it("surfaces an inaccessible queue immediately", async () => {
  await expect(drainWorkQueues(async () => { throw new Error("denied"); })).rejects.toThrow("denied");
});
