// AI-assisted: see AI-ATTRIBUTION.md
import { DeliveryRow, ExpectedStatus, observeDelivery } from "../../scripts/load-fixture/ObserveDelivery";

const expected: ExpectedStatus = { id: "0000000000001000#unique", timestamp: 1000, post: "Measured post", author: {
  alias: "@author", firstName: "Load", lastName: "Author", imageUrl: "photo" } };
const row = (ownerAlias: string): DeliveryRow => ({ ownerAlias, statusKey: expected.id, status: expected });

it("observes every one of 10000 exact recipient rows with bounded reads", async () => {
  const aliases = Array.from({ length: 10_000 }, (_, index) => `@member-${index}`);
  let active = 0, maximum = 0;
  const result = await observeDelivery(aliases, expected, async batch => {
    active++; maximum = Math.max(maximum, active);
    expect(batch.length).toBeLessThanOrEqual(100);
    await Promise.resolve(); active--;
    return batch.map(row);
  }, performance.now());
  expect(result.complete).toBe(true); expect(result.observed).toBe(10_000);
  expect(maximum).toBeLessThanOrEqual(4);
  expect(result.maxJsonBytes).toBeGreaterThan(0);
});
it("rechecks missing/unprocessed recipients without rereading confirmed rows", async () => {
  const read = jest.fn().mockResolvedValueOnce([row("@one")]).mockResolvedValue([row("@two")]);
  const result = await observeDelivery(["@one", "@two"], expected, read, performance.now(), { pauseMs: 0 });
  expect(result.complete).toBe(true);
  expect(read.mock.calls.map(args => args[0])).toEqual([["@one", "@two"], ["@two"]]);
});
it("returns an incomplete result at the deadline", async () => {
  let time = 0;
  const result = await observeDelivery(["@missing"], expected, async () => { time = 1000; return []; }, 0,
    { now: () => time, timeoutMs: 1000 });
  expect(result).toMatchObject({ complete: false, expected: 1, observed: 0, elapsedMs: 1000 });
});
it.each([
  { rows: [row("@foreign")] }, { rows: [row("@one"), row("@one")] },
  { rows: [{ ...row("@one"), status: { ...expected, post: "different" } }] },
  { rows: [{ ...row("@one"), statusKey: "wrong" }] },
])("rejects foreign, duplicate and inconsistent rows", async ({ rows }) => {
  await expect(observeDelivery(["@one"], expected, async () => rows, performance.now())).rejects.toThrow("inconsistent row");
});
it("surfaces storage failures instead of counting a recipient as delivered", async () => {
  await expect(observeDelivery(["@one"], expected, async () => { throw new Error("denied"); }, performance.now())).rejects.toThrow("denied");
});

it("retains completed observations when another batch reaches its abort deadline", async () => {
  let time = 0;
  const aliases = Array.from({ length: 101 }, (_, index) => `@member-${index}`);
  const result = await observeDelivery(aliases, expected, async batch => {
    if (batch.length === 100) return batch.map(row);
    time = 1001; throw Object.assign(new Error("deadline"), { name: "AbortError" });
  }, 0, { now: () => time, timeoutMs: 1000 });
  expect(result).toMatchObject({ complete: false, expected: 101, observed: 100 });
});
it("surfaces an abort before the observation deadline", async () => {
  await expect(observeDelivery(["@one"], expected, async () => {
    throw Object.assign(new Error("early abort"), { name: "AbortError" });
  }, 0, { now: () => 1, timeoutMs: 1000 })).rejects.toThrow("early abort");
});
