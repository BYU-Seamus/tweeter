// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, GetCommand, TransactWriteCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { anything, capture, instance, mock, reset, verify, when } from "@typestrong/ts-mockito";
import { DynamoStoryDAO } from "../../src/dao/aws/DynamoStoryDAO";
import { ConflictError, InvalidStorageInputError, StorageError } from "../../src/dao/Errors";
import { PostingRecord } from "../../src/dao/Records";

const job: PostingRecord = { requestId: "posting-request-0001", delivered: 0, recipients: ["@reader"], status: {
  id: "0000000000001000#stable", timestamp: 1000, post: "Hello", author: { alias: "@author", firstName: "A", lastName: "User", imageUrl: "photo" }
} };
const cancelled = (code: string) => Object.assign(new Error("private detail"), { name: "TransactionCanceledException", CancellationReasons: [{ Code: code }] });
const conditional = Object.assign(new Error(), { name: "ConditionalCheckFailedException" });
describe("durable posting journal", () => {
  const client = mock(DynamoDBDocumentClient);
  const stories = new DynamoStoryDAO(instance(client), "stories", "users");
  beforeEach(() => reset(client));

  it("reads an author-scoped posting intent consistently without exposing it as a status", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {}, Item: { posting: job } });
    expect(await stories.getPost("@author", job.requestId)).toEqual(job);
    expect((capture(client.send).last()[0] as GetCommand).input).toEqual({ TableName: "stories", Key: { ownerAlias: "@author", statusKey: "!post#posting-request-0001" }, ConsistentRead: true });
  });

  it.each([0, 7])("creates the story and immutable intent atomically with audience version %s", async version => {
    when(client.send(anything())).thenResolve({ $metadata: {} });
    await stories.beginPost(job, version, 1);
    const writes = (capture(client.send).last()[0] as TransactWriteCommand).input.TransactItems!;
    expect(writes).toHaveLength(3);
    expect(writes[0].ConditionCheck).toMatchObject({ TableName: "users", Key: { alias: "@author" }, ExpressionAttributeValues: { ":count": 1, ":version": version } });
    expect(writes[0].ConditionCheck?.ConditionExpression).toContain("followerCount = :count");
    expect(writes[0].ConditionCheck?.ConditionExpression?.includes("attribute_not_exists(relationshipVersion)")).toBe(version === 0);
    expect(writes[1].Put?.Item).toEqual({ ownerAlias: "@author", statusKey: "!post#posting-request-0001", posting: job });
    expect(writes[2].Put?.Item).toEqual({ ownerAlias: "@author", statusKey: job.status.id, status: job.status });
    expect(writes.slice(1).every(write => write.Put?.ConditionExpression === "attribute_not_exists(statusKey)")).toBe(true);
  });

  it("distinguishes stale snapshots/duplicate intents from an outage", async () => {
    when(client.send(anything())).thenReject(cancelled("ConditionalCheckFailed"));
    await expect(stories.beginPost(job, 1, 1)).rejects.toBeInstanceOf(ConflictError);
    when(client.send(anything())).thenReject(cancelled("ProvisionedThroughputExceeded"));
    await expect(stories.beginPost(job, 1, 1)).rejects.toBeInstanceOf(StorageError);
  });

  it("requires a complete audience and initial zero progress", async () => {
    await expect(stories.beginPost(job, 0, 2)).rejects.toBeInstanceOf(InvalidStorageInputError);
    await expect(stories.beginPost({ ...job, delivered: 1 }, 0, 1)).rejects.toBeInstanceOf(InvalidStorageInputError);
    verify(client.send(anything())).never();
  });

  it("advances only an existing intent at its expected offset, bounded by its audience", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {} });
    expect(await stories.advancePost("@author", job.requestId, 0, 1)).toBe(1);
    const input = (capture(client.send).last()[0] as UpdateCommand).input;
    expect(input.UpdateExpression).toBe("SET posting.delivered = :next");
    expect(input.ConditionExpression).toContain("attribute_exists(statusKey)");
    expect(input.ConditionExpression).toContain("posting.delivered = :expected");
    expect(input.ConditionExpression).toContain("size(posting.recipients) >= :next");
    expect(input.ExpressionAttributeValues).toEqual({ ":expected": 0, ":next": 1 });
  });

  it("accepts a concurrent newer checkpoint after a consistent reread", async () => {
    when(client.send(anything())).thenReject(conditional).thenResolve({ $metadata: {}, Item: { posting: { ...job, delivered: 1 } } });
    expect(await stories.advancePost("@author", job.requestId, 0, 1)).toBe(1);
    expect((capture(client.send).last()[0] as GetCommand).input.ConsistentRead).toBe(true);
  });

  it.each([null, { ...job, delivered: 0 }])("never recreates missing or incompatible posting progress", async posting => {
    when(client.send(anything())).thenReject(conditional).thenResolve({ $metadata: {}, Item: posting ? { posting } : undefined });
    await expect(stories.advancePost("@author", job.requestId, 0, 1)).rejects.toBeInstanceOf(ConflictError);
    verify(client.send(anything())).twice();
  });

  it.each([[0, 0], [1, 0], [-1, 1], [0, 26]])("rejects invalid progress %s -> %s before storage", async (expected, next) => {
    await expect(stories.advancePost("@author", job.requestId, expected, next)).rejects.toBeInstanceOf(InvalidStorageInputError);
    verify(client.send(anything())).never();
  });

  it("rejects malformed intent IDs before any request", async () => {
    await expect(stories.getPost("@author", "bad!")).rejects.toBeInstanceOf(InvalidStorageInputError);
    verify(client.send(anything())).never();
  });
});
