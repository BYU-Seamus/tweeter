// AI-assisted: see AI-ATTRIBUTION.md
import { Dto, Status, User } from "tweeter-shared";
import { anything, instance, mock, when } from "@typestrong/ts-mockito";
import { FeedChunkDAO } from "../src/dao/FeedChunkDAO";
import { FeedDAO } from "../src/dao/FeedDAO";
import { PostingPlanDAO } from "../src/dao/PostingPlanDAO";
import { FeedChunk } from "../src/dao/PostingChunks";
import { PostingRecord } from "../src/dao/Records";
import { StorageError } from "../src/dao/Errors";
import { FeedChunkQueue } from "../src/queue/FeedChunkQueue";
import { FeedChunkReference } from "../src/queue/FeedChunkReference";
import { PostWorkReference } from "../src/queue/PostWorkReference";
import { QueuePublicationError } from "../src/queue/PostWorkQueue";
import { PostingPlannerService } from "../src/service/PostingPlannerService";
import { FeedChunkDeliveryService } from "../src/service/FeedChunkDeliveryService";
import { PostingWorkHandler } from "../src/handler/PostingWorkHandler";
import { FeedChunkWorkHandler } from "../src/handler/FeedChunkWorkHandler";

const reference = PostWorkReference.from({ authorAlias: "@author", requestId: "posting-request-0001" });
const user = new User("Saved", "Author", "@author", "photo");
const status = new Status("Frozen audience\nhttps://byu.edu", user, 1000, "0000000000001000#saved");

describe("saved-audience planning and chunk delivery", () => {
  let plans: PostingPlanDAO, chunks: FeedChunkDAO, queue: FeedChunkQueue, feeds: FeedDAO;
  let posting: PostingRecord, nextChunk: number, saved: Map<number, FeedChunk>;
  let published: FeedChunkReference[], rows: Map<string, unknown>, order: string[], batches: number[];
  const planner = () => new PostingPlannerService(instance(plans), instance(chunks), instance(queue));
  const worker = () => new FeedChunkDeliveryService(instance(chunks), instance(feeds));
  beforeEach(() => {
    plans = mock<PostingPlanDAO>(); chunks = mock<FeedChunkDAO>(); queue = mock<FeedChunkQueue>(); feeds = mock<FeedDAO>();
    posting = { requestId: reference.requestId, status: { id: status.id!, author: Dto.user(user), timestamp: status.timestamp, post: status.post },
      recipients: Array.from({ length: 205 }, (_, i) => `@reader-${i}`), delivered: 0 };
    nextChunk = 0; saved = new Map(); published = []; rows = new Map(); order = []; batches = [];
    when(plans.get(anything())).thenCall(async () => ({ posting: structuredClone(posting), nextChunk }));
    when(chunks.prepare(anything(), anything())).thenCall(async (ref, chunk) => {
      order.push(`prepare:${ref.chunkIndex}`);
      const current = saved.get(ref.chunkIndex);
      if (current) expect({ ...current, delivered: 0 }).toEqual({ ...chunk, delivered: 0 });
      else saved.set(ref.chunkIndex, structuredClone(chunk));
    });
    when(queue.send(anything())).thenCall(async ref => { order.push(`send:${ref.chunkIndex}`); published.push(ref); });
    when(plans.advance(anything(), anything(), anything())).thenCall(async (_ref, expected, next) => {
      expect(nextChunk).toBe(expected); order.push(`advance:${next}`); return nextChunk = next;
    });
    when(chunks.get(anything())).thenCall(async ref => structuredClone(saved.get(ref.chunkIndex) ?? null));
    when(chunks.advance(anything(), anything(), anything())).thenCall(async (ref, expected, next) => {
      expect(saved.get(ref.chunkIndex)!.delivered).toBe(expected); saved.get(ref.chunkIndex)!.delivered = next; return next;
    });
    when(feeds.deliver(anything(), anything())).thenCall(async (recipients, record) => {
      batches.push(recipients.length);
      for (const alias of recipients) rows.set(`${alias}:${record.id}`, record);
    });
  });

  it("prepares immutable 100/100/5 chunks before sending reference-only work and checkpointing", async () => {
    await planner().plan(reference);
    expect([...saved.values()].map(chunk => chunk.recipients.length)).toEqual([100, 100, 5]);
    expect([...saved.values()].flatMap(chunk => chunk.recipients)).toEqual(posting.recipients);
    expect(order).toEqual(["prepare:0", "send:0", "advance:1", "prepare:1", "send:1", "advance:2", "prepare:2", "send:2", "advance:3"]);
    expect(published.map(ref => JSON.parse(JSON.stringify(ref)))).toEqual([0, 1, 2].map(chunkIndex => ({ ...reference, chunkIndex })));
    expect([...saved.values()].every(chunk => JSON.stringify(chunk.status) === JSON.stringify(posting.status))).toBe(true);
    await planner().plan(reference);
    expect(published).toHaveLength(3);
  });

  it("retains a prepared chunk on send failure and resumes the same saved identity", async () => {
    let count = 0;
    when(queue.send(anything())).thenCall(async ref => {
      if (++count === 2) throw new QueuePublicationError();
      published.push(ref);
    });
    await expect(planner().plan(reference)).rejects.toBeInstanceOf(QueuePublicationError);
    expect(nextChunk).toBe(1); expect(saved.size).toBe(2);
    await planner().plan(reference);
    expect(nextChunk).toBe(3); expect(published.map(ref => ref.chunkIndex)).toEqual([0, 1, 2]);
  });

  it.each([false, true])("recovers an uncertain planning checkpoint (committed=%s) without resetting prepared delivery progress", async committed => {
    when(plans.advance(anything(), anything(), anything())).thenCall(async (_ref, _expected, next) => {
      if (committed) nextChunk = next;
      throw new StorageError();
    });
    await expect(planner().plan(reference)).rejects.toBeInstanceOf(StorageError);
    saved.get(0)!.delivered = 25;
    when(plans.advance(anything(), anything(), anything())).thenCall(async (_ref, _e, next) => nextChunk = next);
    await planner().plan(reference);
    expect(saved.get(0)!.delivered).toBe(25); expect(nextChunk).toBe(3);
    expect(published.filter(ref => ref.chunkIndex === 0)).toHaveLength(committed ? 1 : 2);
  });

  it("accepts newer competing planning progress", async () => {
    when(plans.advance(anything(), 0, 1)).thenCall(async () => nextChunk = 2);
    await planner().plan(reference);
    expect(published.map(ref => ref.chunkIndex)).toEqual([0, 2]); expect(nextChunk).toBe(3);
  });

  it.each([-1, 0, 4, 1.5])("rejects an impossible returned planning checkpoint %s", async checkpoint => {
    when(plans.advance(anything(), anything(), anything())).thenResolve(checkpoint);
    await expect(planner().plan(reference)).rejects.toBeInstanceOf(StorageError);
    expect(published).toHaveLength(1);
  });

  it("preserves a budget stop between chunks for a fresh worker to resume", async () => {
    let checks = 0;
    await expect(planner().plan(reference, () => { if (++checks === 2) throw new Error("budget"); })).rejects.toThrow("budget");
    expect(nextChunk).toBe(1); expect(saved.size).toBe(1);
    await planner().plan(reference); expect(nextChunk).toBe(3);
  });

  it.each(["missing", "author", "request", "progress", "duplicate", "oversized", "plan"])("rejects inconsistent %s journals before preparing work", async kind => {
    if (kind === "missing") when(plans.get(anything())).thenResolve(null);
    if (kind === "author") posting.status.author.alias = "@other";
    if (kind === "request") posting.requestId = "another-request-0001";
    if (kind === "progress") posting.delivered = 206;
    if (kind === "duplicate") posting.recipients[1] = posting.recipients[0];
    if (kind === "oversized") posting.recipients = Array.from({ length: 10001 }, (_, i) => `@r${i}`);
    if (kind === "plan") nextChunk = 4;
    await expect(planner().plan(reference)).rejects.toBeInstanceOf(StorageError);
    expect(saved.size).toBe(0); expect(published).toHaveLength(0);
  });

  it("completes an empty audience without creating empty chunks", async () => {
    posting.recipients = [];
    await planner().plan(reference); expect(saved.size).toBe(0); expect(published).toHaveLength(0);
  });

  it("migrates a legacy delivered prefix while allowing remaining chunks to finish out of order", async () => {
    posting.delivered = 125;
    for (const alias of posting.recipients.slice(0, 125)) rows.set(`${alias}:${posting.status.id}`, posting.status);
    await planner().plan(reference);
    expect([...saved.values()].map(chunk => chunk.delivered)).toEqual([100, 25, 0]);
    for (const ref of [...published].reverse()) await worker().deliver(ref);
    expect(rows.size).toBe(205); expect([...saved.values()].map(chunk => chunk.delivered)).toEqual([100, 100, 5]);
    expect(batches).toEqual([5, 25, 25, 25]);
    for (const ref of published) await worker().deliver(ref);
    expect(batches).toHaveLength(4); expect(posting.delivered).toBe(125);
  });

  it("recovers partial feed writes and only advances complete batches", async () => {
    posting.recipients = posting.recipients.slice(0, 90); await planner().plan(reference);
    let calls = 0;
    when(feeds.deliver(anything(), anything())).thenCall(async (recipients, record) => {
      const partial = ++calls === 2;
      for (const alias of partial ? recipients.slice(0, 5) : recipients) rows.set(`${alias}:${record.id}`, record);
      if (partial) throw new StorageError();
    });
    await expect(worker().deliver(published[0])).rejects.toBeInstanceOf(StorageError);
    expect(saved.get(0)!.delivered).toBe(25); expect(rows.size).toBe(30);
    await worker().deliver(published[0]); expect(rows.size).toBe(90); expect(saved.get(0)!.delivered).toBe(90);
  });

  it.each([false, true])("recovers uncertain feed checkpoints (committed=%s) with stable feed keys", async committed => {
    posting.recipients = posting.recipients.slice(0, 40); await planner().plan(reference);
    when(chunks.advance(anything(), anything(), anything())).thenCall(async (_ref, _expected, next) => {
      if (committed) saved.get(0)!.delivered = next;
      throw new StorageError();
    });
    await expect(worker().deliver(published[0])).rejects.toBeInstanceOf(StorageError);
    expect(rows.size).toBe(25);
    when(chunks.advance(anything(), anything(), anything())).thenCall(async (_ref, _e, next) => { saved.get(0)!.delivered = next; return next; });
    await worker().deliver(published[0]); expect(rows.size).toBe(40); expect(saved.get(0)!.delivered).toBe(40);
  });

  it("accepts compatible newer chunk progress from a competing worker", async () => {
    posting.recipients = posting.recipients.slice(0, 100); await planner().plan(reference);
    when(chunks.advance(anything(), 0, 25)).thenCall(async () => {
      for (const alias of posting.recipients.slice(25, 50)) rows.set(`${alias}:${posting.status.id}`, posting.status);
      saved.get(0)!.delivered = 50; return 50;
    });
    await worker().deliver(published[0]); expect(rows.size).toBe(100); expect(batches).toEqual([25, 25, 25]);
  });

  it.each([-1, 0, 24, 101, 1.5])("rejects an impossible returned delivery checkpoint %s", async checkpoint => {
    await planner().plan(reference);
    when(chunks.advance(anything(), anything(), anything())).thenResolve(checkpoint);
    await expect(worker().deliver(published[0])).rejects.toBeInstanceOf(StorageError);
    expect(batches).toEqual([25]);
  });

  it("preserves delivered progress when the caller's budget stops between feed batches", async () => {
    await planner().plan(reference); let checks = 0;
    await expect(worker().deliver(published[0], () => { if (++checks === 2) throw new Error("budget"); })).rejects.toThrow("budget");
    expect(saved.get(0)!.delivered).toBe(25);
    await worker().deliver(published[0]); expect(rows.size).toBe(100);
  });

  it.each(["missing", "progress", "author", "duplicate", "oversized"])("fails invalid %s chunks without writing feeds", async kind => {
    await planner().plan(reference);
    if (kind === "missing") saved.delete(0);
    if (kind === "progress") saved.get(0)!.delivered = 101;
    if (kind === "author") saved.get(0)!.status.author.alias = "@other";
    if (kind === "duplicate") saved.get(0)!.recipients[1] = saved.get(0)!.recipients[0];
    if (kind === "oversized") saved.get(0)!.recipients.push("@extra");
    await expect(worker().deliver(published[0])).rejects.toBeInstanceOf(StorageError);
    expect(rows.size).toBe(0);
  });

  it("plans and delivers all 10k saved recipients through both real handlers with independent chunk progress", async () => {
    // Synthetic offline journal: not a claim that the current API accepts 10k or meets latency targets.
    posting.recipients = Array.from({ length: 10000 }, (_, i) => `@r${i}`);
    const first = new PostingWorkHandler({ deliver: ref => planner().plan(ref) });
    expect(await first.handle([{ messageId: "plan", body: JSON.stringify(reference) }])).toEqual([]);
    expect(published).toHaveLength(100);
    const second = new FeedChunkWorkHandler(worker());
    const work = [...published].reverse().map((ref, i) => ({ messageId: String(i), body: JSON.stringify(ref) }));
    expect(await second.handle(work)).toEqual([]);
    expect(await second.handle(work)).toEqual([]);
    expect(rows.size).toBe(10000); expect(batches).toHaveLength(400); expect(batches.every(size => size === 25)).toBe(true);
    expect([...saved.values()].every(chunk => chunk.delivered === 100)).toBe(true);
    expect(new Set([...saved.values()].flatMap(chunk => chunk.recipients))).toEqual(new Set(posting.recipients));
  });
});
