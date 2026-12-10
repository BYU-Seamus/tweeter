// AI-assisted: see AI-ATTRIBUTION.md
import { PacedFeedDAO } from "../src/dao/PacedFeedDAO";
import { StoredStatus } from "../src/dao/Records";
import { readFileSync } from "node:fs";
import { join } from "node:path";
const status: StoredStatus = { id: "0000000000001000#one", timestamp: 1000, post: "Hello",
  author: { alias: "@a", firstName: "A", lastName: "User", imageUrl: "https://image" } };
function fixture(duration = 0) {
  let time = 0;
  const delegate = { deliver: jest.fn(async () => { time += duration; }), page: jest.fn(async () => ({ items: [], cursor: null })) };
  const pause = jest.fn(async (_ms: number) => {});
  return { delegate, pause, paced: new PacedFeedDAO(delegate, 20, pause, () => time) };
}
it("paces five consumers to 100 single-WCU rows/second, subtracting actual write time", async () => {
  const { paced, pause } = fixture(125);
  await paced.deliver(Array.from({ length: 25 }, (_, i) => `@${i}`), status);
  expect(pause).toHaveBeenCalledWith(1125);
  const template = JSON.parse(readFileSync(join(__dirname, "../template.json"), "utf8"));
  const worker = template.Resources.DeliverFeedChunkFunction.Properties;
  expect(worker.Events.Queue.Properties.ScalingConfig.MaximumConcurrency).toBe(5);
  expect(worker.Events.Queue.Properties.BatchSize).toBe(5);
  // Five 100-recipient, single-WCU chunks at 20 WCUs/s fit below the timeout reserve.
  expect(worker.Timeout).toBeGreaterThanOrEqual(5 * 100 / 20 + 5);
});
it("rounds UTF-8 item costs separately and does not double-count duplicate recipients", async () => {
  const { paced, pause } = fixture();
  await paced.deliver(["@one", "@two", "@one"], { ...status, post: "😀".repeat(280) });
  expect(pause).toHaveBeenCalledWith(200); // Two rows of two WCUs at 20 WCUs/s.
});
it("does not add delay after slow writes or empty input", async () => {
  const { paced, pause } = fixture(1000);
  await paced.deliver(["@one"], status); await paced.deliver([], status);
  expect(pause).not.toHaveBeenCalled();
});
it("leaves failed writes retryable and forwards page reads unchanged", async () => {
  const { paced, pause, delegate } = fixture();
  delegate.deliver.mockRejectedValueOnce(new Error("retained failure"));
  await expect(paced.deliver(["@one"], status)).rejects.toThrow("retained failure");
  expect(pause).not.toHaveBeenCalled();
  const page = { limit: 5 }; await paced.page("@one", page);
  expect(delegate.page).toHaveBeenCalledWith("@one", page);
});
it.each([0, -1, Infinity, NaN])("rejects invalid write rate %s", rate => {
  expect(() => new PacedFeedDAO(fixture().delegate, rate)).toThrow("Invalid feed write rate");
});
