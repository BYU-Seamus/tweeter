// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, GetCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { anything, capture, instance, mock, reset, verify, when } from "@typestrong/ts-mockito";
import { DynamoFeedChunkDAO } from "../../src/dao/aws/DynamoFeedChunkDAO";
import { DynamoPostingPlanDAO } from "../../src/dao/aws/DynamoPostingPlanDAO";
import { ConflictError, InvalidStorageInputError, StorageError } from "../../src/dao/Errors";
import { FeedChunk } from "../../src/dao/PostingChunks";
import { PostingRecord } from "../../src/dao/Records";
import { FeedChunkReference } from "../../src/queue/FeedChunkReference";
import { PostWorkReference } from "../../src/queue/PostWorkReference";

const reference = PostWorkReference.from({ authorAlias: "@author", requestId: "posting-request-0001" });
const chunkReference = FeedChunkReference.from({ ...reference, chunkIndex: 1 });
const job: PostingRecord = { requestId: reference.requestId, delivered: 25, recipients: Array.from({ length: 205 }, (_, i) => `@r${i}`), status: {
  id: "0000000000001000#saved", timestamp: 1000, post: "Saved", author: { alias: "@author", firstName: "A", lastName: "U", imageUrl: "photo" }
} };
const chunk: FeedChunk = { status: job.status, recipients: job.recipients.slice(100, 200), delivered: 0 };
const progress = (nextChunk: number) => ({ version: 1, chunkSize: 100, nextChunk });
const conditional = Object.assign(new Error("private AWS details"), { name: "ConditionalCheckFailedException" });

describe("chunk storage and planning checkpoints", () => {
  const client = mock(DynamoDBDocumentClient);
  const chunks = new DynamoFeedChunkDAO(instance(client), "stories"), plans = new DynamoPostingPlanDAO(instance(client), "stories");
  beforeEach(() => reset(client));

  it("resumes old inline journals with implicit zero planning progress", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {}, Item: { posting: job } });
    expect(await plans.get(reference)).toEqual({ posting: job, nextChunk: 0 });
    expect((capture(client.send).last()[0] as GetCommand).input).toEqual({ TableName: "stories", Key: { ownerAlias: "@author", statusKey: `!post#${reference.requestId}` }, ConsistentRead: true });
  });

  it.each([null, {}, { version: 2, chunkSize: 100, nextChunk: 0 }, { ...progress(0), chunkSize: 25 }, progress(-1), progress(4), progress(101), progress(1.5)])(
    "does not silently reinterpret invalid planning format %s", async planning => {
      when(client.send(anything())).thenResolve({ $metadata: {}, Item: { posting: job, planning } });
      await expect(plans.get(reference)).rejects.toBeInstanceOf(StorageError);
    });

  it.each([0, 1])("advances one published chunk from %s without creating a missing journal", async expected => {
    when(client.send(anything())).thenResolve({ $metadata: {} });
    expect(await plans.advance(reference, expected, expected + 1)).toBe(expected + 1);
    const input = (capture(client.send).last()[0] as UpdateCommand).input;
    expect(input.UpdateExpression).toBe("SET planning = :next");
    expect(input.ConditionExpression).toContain("attribute_exists(statusKey)");
    expect(input.ConditionExpression).toContain("size(posting.recipients) > :start");
    expect(input.ConditionExpression?.includes("attribute_not_exists(planning)")).toBe(expected === 0);
    expect(input.ExpressionAttributeValues).toEqual({ ":next": progress(expected + 1), ":expected": progress(expected),
      ":request": reference.requestId, ":start": expected * 100 });
  });

  it("accepts newer competing publication progress after a consistent reread", async () => {
    when(client.send(anything())).thenReject(conditional).thenResolve({ $metadata: {}, Item: { posting: job, planning: progress(2) } });
    expect(await plans.advance(reference, 0, 1)).toBe(2);
    expect((capture(client.send).last()[0] as GetCommand).input.ConsistentRead).toBe(true);
  });

  it.each([undefined, { posting: job }])("rejects missing/regressed/out-of-range race outcomes", async Item => {
    when(client.send(anything())).thenReject(conditional).thenResolve({ $metadata: {}, Item });
    await expect(plans.advance(reference, 0, 1)).rejects.toBeInstanceOf(ConflictError);
  });

  it.each([[-1, 0], [0, 2], [0, 0], [100, 101], [1.5, 2.5]])("rejects invalid planning updates %s -> %s", async (expected, next) => {
    await expect(plans.advance(reference, expected, next)).rejects.toBeInstanceOf(InvalidStorageInputError);
    verify(client.send(anything())).never();
  });

  it("prepares immutable audience/status without resetting an existing delivered prefix", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {} });
    await chunks.prepare(chunkReference, chunk);
    const input = (capture(client.send).last()[0] as UpdateCommand).input;
    expect(input.Key).toEqual({ ownerAlias: "@author", statusKey: `!feedchunk#${reference.requestId}#001` });
    expect(input.UpdateExpression).toBe("SET audience = if_not_exists(audience, :audience), delivered = if_not_exists(delivered, :delivered)");
    expect(input.ConditionExpression).toBe("attribute_not_exists(statusKey) OR (audience = :audience AND attribute_exists(delivered))");
    expect(input.ExpressionAttributeValues).toEqual({ ":audience": { status: chunk.status, recipients: chunk.recipients }, ":delivered": 0 });
  });

  it("does not replace an immutable chunk after incompatible preparation", async () => {
    when(client.send(anything())).thenReject(conditional);
    await expect(chunks.prepare(chunkReference, chunk)).rejects.toBeInstanceOf(ConflictError);
    verify(client.send(anything())).once();
  });

  it("reads a chunk consistently without loading the original full audience", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {}, Item: { audience: { status: chunk.status, recipients: chunk.recipients }, delivered: 25 } });
    expect(await chunks.get(chunkReference)).toEqual({ ...chunk, delivered: 25 });
    expect((capture(client.send).last()[0] as GetCommand).input).toEqual({ TableName: "stories", Key: { ownerAlias: "@author", statusKey: `!feedchunk#${reference.requestId}#001` }, ConsistentRead: true });
  });

  it.each([{ ...chunk, delivered: -1 }, { ...chunk, delivered: 101 }, { ...chunk, recipients: [] },
    { ...chunk, recipients: ["@same", "@same"] }, { ...chunk, recipients: ["é".repeat(51)] },
    { ...chunk, recipients: Array.from({ length: 101 }, (_, i) => `@r${i}`) }])("rejects invalid prepared chunks before sending", async invalid => {
      await expect(chunks.prepare(chunkReference, invalid)).rejects.toBeInstanceOf(InvalidStorageInputError);
      verify(client.send(anything())).never();
    });

  it("does not acknowledge missing or malformed stored chunks", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {} }).thenResolve({ $metadata: {}, Item: { delivered: 0 } });
    expect(await chunks.get(chunkReference)).toBeNull();
    await expect(chunks.get(chunkReference)).rejects.toBeInstanceOf(StorageError);
  });

  it("advances only completed bounded batches on an existing chunk", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {} });
    expect(await chunks.advance(chunkReference, 0, 25)).toBe(25);
    const input = (capture(client.send).last()[0] as UpdateCommand).input;
    expect(input.ConditionExpression).toBe("attribute_exists(statusKey) AND delivered = :expected AND size(audience.recipients) >= :next");
    expect(input.ExpressionAttributeValues).toEqual({ ":expected": 0, ":next": 25 });
  });

  it("accepts compatible newer delivery progress after losing a checkpoint race", async () => {
    when(client.send(anything())).thenReject(conditional).thenResolve({ $metadata: {}, Item: { audience: { status: chunk.status, recipients: chunk.recipients }, delivered: 50 } });
    expect(await chunks.advance(chunkReference, 0, 25)).toBe(50);
  });

  it.each([undefined, { audience: { status: chunk.status, recipients: chunk.recipients }, delivered: 0 }])("does not recreate missing/incompatible checkpoints", async Item => {
    when(client.send(anything())).thenReject(conditional).thenResolve({ $metadata: {}, Item });
    await expect(chunks.advance(chunkReference, 0, 25)).rejects.toBeInstanceOf(ConflictError);
  });

  it.each([[0, 0], [1, 0], [-1, 1], [0, 26]])("rejects invalid feed progress %s -> %s", async (expected, next) => {
    await expect(chunks.advance(chunkReference, expected, next)).rejects.toBeInstanceOf(InvalidStorageInputError);
    verify(client.send(anything())).never();
  });

  it("keeps SDK failures behind storage errors", async () => {
    when(client.send(anything())).thenReject(new Error("private details"));
    await expect(chunks.prepare(chunkReference, chunk)).rejects.toThrow("Storage operation failed");
    await expect(chunks.advance(chunkReference, 0, 25)).rejects.toBeInstanceOf(StorageError);
    await expect(plans.advance(reference, 0, 1)).rejects.toBeInstanceOf(StorageError);
  });
});
