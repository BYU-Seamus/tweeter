// AI-assisted: see AI-ATTRIBUTION.md
import { DeleteCommand, DynamoDBDocumentClient, QueryCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { anything, capture, instance, mock, reset, verify, when } from "@typestrong/ts-mockito";
import { DynamoStoryDAO } from "../../src/dao/aws/DynamoStoryDAO";
import { DynamoPostingOutboxDAO, postingOutboxKey } from "../../src/dao/aws/DynamoPostingOutboxDAO";
import { ConflictError, InvalidStorageInputError, StorageError } from "../../src/dao/Errors";
import { encodeCursor } from "../../src/dao/aws/Pagination";
import { PostingRecord } from "../../src/dao/Records";
import { PostWorkReference } from "../../src/queue/PostWorkReference";

const reference = PostWorkReference.from({ authorAlias: "@author", requestId: "posting-request-0001" });
const job: PostingRecord = { requestId: reference.requestId, delivered: 0, deliveryMode: "queued", recipients: ["@reader"], status: {
  id: "0000000000001000#stable", timestamp: 1000, post: "Hello", author: { alias: "@author", firstName: "A", lastName: "User", imageUrl: "photo" }
} };
const row = { ...postingOutboxKey(reference), reference: { ...reference } };

describe("transactional posting outbox", () => {
  const client = mock(DynamoDBDocumentClient);
  const stories = new DynamoStoryDAO(instance(client), "stories", "users");
  const outbox = new DynamoPostingOutboxDAO(instance(client), "stories");
  beforeEach(() => reset(client));

  it("creates audience condition, story, queued journal and outbox in one conditional transaction", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {} });
    await stories.acceptPost(job, 7, 1);
    const writes = (capture(client.send).last()[0] as TransactWriteCommand).input.TransactItems!;
    expect(writes).toHaveLength(4);
    expect(writes[0].ConditionCheck?.ExpressionAttributeValues).toEqual({ ":count": 1, ":version": 7 });
    expect(writes[1].Put?.Item?.posting).toEqual(job);
    expect(writes[2].Put?.Item?.status).toEqual(job.status);
    expect(writes[3].Put).toEqual({ TableName: "stories", Item: row, ConditionExpression: "attribute_not_exists(statusKey)" });
    verify(client.send(anything())).once();
  });

  it.each(["ConditionalCheckFailed", "ProvisionedThroughputExceeded"])("propagates transaction failure %s without a separate marker write", async code => {
    when(client.send(anything())).thenReject(Object.assign(new Error("private AWS details"), {
      name: "TransactionCanceledException", CancellationReasons: [{ Code: code }]
    }));
    await expect(stories.acceptPost(job, 7, 1)).rejects.toBeInstanceOf(code === "ConditionalCheckFailed" ? ConflictError : StorageError);
    verify(client.send(anything())).once();
  });

  it.each([
    { ...job, deliveryMode: undefined }, { ...job, delivered: 1 }, { ...job, recipients: [] }
  ])("rejects incompatible queued snapshots before writing", async posting => {
    await expect(stories.acceptPost(posting, 7, 1)).rejects.toBeInstanceOf(InvalidStorageInputError);
    verify(client.send(anything())).never();
  });

  it("does not allow the synchronous path to create a queued journal without an outbox", async () => {
    await expect(stories.beginPost(job, 7, 1)).rejects.toBeInstanceOf(InvalidStorageInputError);
    verify(client.send(anything())).never();
  });

  it("queries pending markers consistently in their known partition and continues after a deleted marker", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {}, Items: [row], LastEvaluatedKey: postingOutboxKey(reference) })
      .thenResolve({ $metadata: {}, Items: [] });
    const first = await outbox.pending({ limit: 2 });
    expect(first.items).toEqual([reference]); expect(first.cursor).not.toBeNull();
    const query = (capture(client.send).first()[0] as QueryCommand).input;
    expect(query).toEqual({ TableName: "stories", KeyConditionExpression: "ownerAlias = :owner AND begins_with(statusKey, :prefix)",
      ExpressionAttributeValues: { ":owner": "!posting-outbox", ":prefix": "!dispatch#" }, ConsistentRead: true, Limit: 2 });
    expect(await outbox.pending({ limit: 2, cursor: first.cursor })).toEqual({ items: [], cursor: null });
    expect((capture(client.send).last()[0] as QueryCommand).input.ExclusiveStartKey).toEqual(postingOutboxKey(reference));
  });

  it.each(["wrong-scope", "wrong-partition", "wrong-prefix"])("rejects %s cursors", async kind => {
    const key = { ...postingOutboxKey(reference) };
    if (kind === "wrong-partition") key.ownerAlias = "@other";
    if (kind === "wrong-prefix") key.statusKey = job.status.id;
    const cursor = encodeCursor(kind === "wrong-scope" ? "story:@author" : "posting-outbox:v1", key);
    await expect(outbox.pending({ limit: 2, cursor })).rejects.toBeInstanceOf(InvalidStorageInputError);
    verify(client.send(anything())).never();
  });

  it.each([0, 101])("rejects invalid page limit %s", async limit => {
    await expect(outbox.pending({ limit })).rejects.toBeInstanceOf(InvalidStorageInputError);
    verify(client.send(anything())).never();
  });

  it.each([
    { ...row, reference: { ...reference, token: "secret" } },
    { ...row, statusKey: "!dispatch#incorrect" },
    { ...row, ownerAlias: "@foreign" },
    { ...row, reference: null }
  ])("does not silently drop malformed persisted markers", async item => {
    when(client.send(anything())).thenResolve({ $metadata: {}, Items: [item] });
    await expect(outbox.pending({ limit: 2 })).rejects.toBeInstanceOf(StorageError);
  });

  it("retires only the exact immutable reference and tolerates a repeated removal", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {} });
    await outbox.remove(reference); await outbox.remove(reference);
    expect((capture(client.send).last()[0] as DeleteCommand).input).toEqual({
      TableName: "stories", Key: postingOutboxKey(reference),
      ConditionExpression: "attribute_not_exists(statusKey) OR #reference = :reference",
      ExpressionAttributeNames: { "#reference": "reference" }, ExpressionAttributeValues: { ":reference": { ...reference } }
    });
  });

  it("keeps SDK details behind the storage abstraction", async () => {
    when(client.send(anything())).thenReject(new Error("private AWS details"));
    await expect(outbox.pending({ limit: 2 })).rejects.toThrow("Storage operation failed");
    await expect(outbox.remove(reference)).rejects.toBeInstanceOf(StorageError);
  });

  it("keeps marker identities distinct for punctuation/UTF-8 legacy aliases and request IDs", () => {
    const aliases = ["@a", "a", "@a.b", "@a/b", "é", "!posting-outbox"];
    const keys = aliases.map(authorAlias => postingOutboxKey(PostWorkReference.from({ authorAlias, requestId: reference.requestId })).statusKey);
    expect(new Set(keys).size).toBe(aliases.length);
    expect(keys.every(key => !/^\d/.test(key))).toBe(true);
  });
});
