// AI-assisted: see AI-ATTRIBUTION.md
import { Context, DynamoDBStreamEvent } from "aws-lambda";
import { anything, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { AsyncPostingDAO, AudienceHistoryDAO, HistoryPosting, HistoryPlan, initialHistoryPlan } from "../src/dao/AsyncPostingDAO";
import { FeedChunkDAO } from "../src/dao/FeedChunkDAO";
import { FeedChunkQueue } from "../src/queue/FeedChunkQueue";
import { PostWorkReference } from "../src/queue/PostWorkReference";
import { StorageError, ConflictError } from "../src/dao/Errors";
import { PostingPlannerService } from "../src/service/PostingPlannerService";
import { HistoryPostingPlannerService } from "../src/service/HistoryPostingPlannerService";
import { dispatchOutboxStream, OutboxPublisher } from "../src/handler/OutboxStreamHandler";
import { remainingBudget, sqsFailures } from "../src/handler/QueueRuntime";

const reference = PostWorkReference.from({ authorAlias: "@author", requestId: "posting-request-0001" });
const record: HistoryPosting = { deliveryMode: "history", requestId: reference.requestId, recipientCount: 105, audienceVersion: 2,
  status: { id: "0000000000001000#saved", timestamp: 1000, post: "Saved", author: { alias: "@author", firstName: "A", lastName: "U", imageUrl: "p" } } };

describe("history planning retry boundaries", () => {
  let posts: AsyncPostingDAO, history: AudienceHistoryDAO, chunks: FeedChunkDAO, queue: FeedChunkQueue;
  let legacy: PostingPlannerService, progress: HistoryPlan, planned: number[];
  const planner = () => new HistoryPostingPlannerService(instance(posts), instance(history), instance(chunks), instance(queue), instance(legacy));
  beforeEach(() => {
    posts = mock<AsyncPostingDAO>(); history = mock<AudienceHistoryDAO>(); chunks = mock<FeedChunkDAO>(); queue = mock<FeedChunkQueue>(); legacy = mock<PostingPlannerService>();
    progress = initialHistoryPlan(); planned = [];
    when(posts.get(anything())).thenResolve(structuredClone(record));
    when(posts.plan(anything())).thenCall(async () => structuredClone(progress));
    when(posts.advancePlan(anything(), anything(), anything())).thenCall(async (_ref, expected, next) => { expect(expected).toEqual(progress); progress = structuredClone(next); });
    when(history.page(anything(), anything(), anything(), anything())).thenCall(async (_author, version, cursor) => {
      expect(version).toBe(2); return cursor === null ? { items: Array.from({ length: 100 }, (_, i) => `@r${i}`), cursor: "100" }
        : { items: Array.from({ length: 5 }, (_, i) => `@r${100 + i}`), cursor: null };
    });
    when(queue.send(anything(), anything())).thenCall(async ref => { planned.push(ref.chunkIndex); });
  });
  it("replays uncertain publication with the same chunk before advancing", async () => {
    let first = true;
    when(queue.send(anything(), anything())).thenCall(async ref => { planned.push(ref.chunkIndex); if (first) { first = false; throw new Error("lost send acknowledgement"); } });
    await expect(planner().plan(reference)).rejects.toThrow("lost send");
    expect(progress.nextChunk).toBe(0);
    await planner().plan(reference);
    expect(planned).toEqual([0, 0, 1]); expect(progress.complete).toBe(true);
  });
  it.each([false, true])("recovers lost planning acknowledgement (committed=%s) in a new planner", async committed => {
    when(posts.advancePlan(anything(), anything(), anything())).thenCall(async (_ref, _e, next) => {
      if (committed) progress = structuredClone(next);
      throw new StorageError();
    });
    await expect(planner().plan(reference)).rejects.toBeInstanceOf(StorageError);
    when(posts.advancePlan(anything(), anything(), anything())).thenCall(async (_ref, _e, next) => { progress = structuredClone(next); });
    await planner().plan(reference);
    expect(planned).toEqual(committed ? [0, 1] : [0, 0, 1]); expect(progress.plannedRecipients).toBe(105);
  });
  it("does not advance or acknowledge an incomplete historical audience", async () => {
    when(history.page(anything(), anything(), anything(), anything())).thenResolve({ items: ["@only-one"], cursor: null });
    await expect(planner().plan(reference)).rejects.toBeInstanceOf(StorageError);
    verify(queue.send(anything())).never(); verify(posts.advancePlan(anything(), anything(), anything())).never();
  });
  it("retains a checkpoint conflict so the source message retries from durable progress", async () => {
    when(posts.advancePlan(anything(), anything(), anything())).thenReject(new ConflictError());
    await expect(planner().plan(reference)).rejects.toBeInstanceOf(ConflictError);
    expect(planned).toEqual([0]);
  });
  it("completes an empty accepted audience without reading historical intervals", async () => {
    when(posts.get(anything())).thenResolve({ ...record, recipientCount: 0 });
    await planner().plan(reference);
    expect(progress.complete).toBe(true);
    verify(history.page(anything(), anything(), anything(), anything())).never(); verify(queue.send(anything())).never();
  });
  it("delegates retained inline journals without querying history", async () => {
    when(posts.get(anything())).thenResolve({ requestId: record.requestId, status: record.status, recipients: ["@r"], delivered: 0 });
    await planner().plan(reference);
    verify(legacy.plan(anything(), anything())).once(); verify(history.page(anything(), anything(), anything(), anything())).never();
  });
});

describe("Lambda acknowledgement and stream recovery", () => {
  afterEach(() => jest.restoreAllMocks());
  it("reports every failed SQS record using the actual event-source response shape", () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    expect(sqsFailures([{ messageId: "one", error: new Error() }, { messageId: "three", error: new Error() }]))
      .toEqual({ batchItemFailures: [{ itemIdentifier: "one" }, { itemIdentifier: "three" }] });
    expect(() => remainingBudget({ getRemainingTimeInMillis: () => 1000 } as Context)()).toThrow("budget");
  });
  it("handles all outbox inserts, retains failed sequence numbers and ignores unrelated changes", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const publisher = mock<OutboxPublisher>();
    when(publisher.publish(anything())).thenReject(new Error("send failed")).thenResolve();
    const image = { ownerAlias: { S: "!posting-outbox" }, reference: { M: { authorAlias: { S: reference.authorAlias }, requestId: { S: reference.requestId } } } };
    const event = { Records: [
      { eventName: "INSERT", dynamodb: { SequenceNumber: "1", NewImage: image } },
      { eventName: "INSERT", dynamodb: { SequenceNumber: "2", NewImage: image } },
      { eventName: "MODIFY", dynamodb: { SequenceNumber: "3", NewImage: image } },
      { eventName: "INSERT", dynamodb: { SequenceNumber: "4", NewImage: { ownerAlias: { S: "@public-story" } } } }
    ] } as DynamoDBStreamEvent;
    expect(await dispatchOutboxStream(event, instance(publisher), () => {})).toEqual({ batchItemFailures: [{ itemIdentifier: "1" }] });
    verify(publisher.publish(anything())).twice();
  });
});
