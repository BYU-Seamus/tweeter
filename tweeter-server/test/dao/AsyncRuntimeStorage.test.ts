// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, GetCommand, QueryCommand, TransactWriteCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { anything, capture, instance, mock, reset, verify, when } from "@typestrong/ts-mockito";
import { DynamoAudienceHistoryDAO, audienceHistoryKey } from "../../src/dao/aws/DynamoAudienceHistoryDAO";
import { DynamoAsyncPostingDAO } from "../../src/dao/aws/DynamoAsyncPostingDAO";
import { DynamoFollowDAO } from "../../src/dao/aws/DynamoFollowDAO";
import { HistoryPosting, initialHistoryPlan } from "../../src/dao/AsyncPostingDAO";
import { PostWorkReference } from "../../src/queue/PostWorkReference";
import { ConflictError, StorageError } from "../../src/dao/Errors";

const reference = PostWorkReference.from({ authorAlias: "@author", requestId: "posting-request-0001" });
const posting: HistoryPosting = { requestId: reference.requestId, deliveryMode: "history", audienceVersion: 7, recipientCount: 10000,
  status: { id: "0000000000001000#saved", timestamp: 1000, post: "Saved", author: { alias: "@author", firstName: "A", lastName: "U", imageUrl: "p" } } };
const cancelled = (index: number) => Object.assign(new Error("private SDK detail"), { name: "TransactionCanceledException",
  CancellationReasons: [0, 1, 2, 3].map(i => ({ Code: i === index ? "ConditionalCheckFailed" : "None" })) });

describe("constant-size accepted journal", () => {
  const client = mock(DynamoDBDocumentClient), posts = new DynamoAsyncPostingDAO(instance(client), "stories", "users");
  beforeEach(() => reset(client));
  it("atomically commits a ready version/count condition with story, journal and outbox only", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {} });
    await posts.accept(posting);
    const writes = (capture(client.send).last()[0] as TransactWriteCommand).input.TransactItems!;
    expect(writes).toHaveLength(4);
    expect(writes[0].ConditionCheck?.ConditionExpression).toContain("audienceHistoryReady = :ready OR followerCount = :zero");
    expect(writes[0].ConditionCheck?.ExpressionAttributeValues).toEqual({ ":count": 10000, ":version": 7, ":ready": true, ":zero": 0 });
    expect(writes[1].Put?.Item?.posting).toEqual(posting);
    expect(writes[2].Put?.Item?.status).toEqual(posting.status);
    expect(writes[3].Put?.Item?.reference).toEqual({ ...reference });
    expect(JSON.stringify(writes)).not.toContain('"recipients"');
  });
  it("distinguishes a failed audience/dedup condition from an uncertain write", async () => {
    when(client.send(anything())).thenReject(cancelled(0));
    await expect(posts.accept(posting)).rejects.toBeInstanceOf(ConflictError);
    when(client.send(anything())).thenReject(new Error("timeout"));
    await expect(posts.accept(posting)).rejects.toBeInstanceOf(StorageError);
  });
  it("bounds planning checkpoints and requires exact total membership before completion", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {} });
    const expected = initialHistoryPlan(), next = { ...expected, nextChunk: 1, plannedRecipients: 100, cursor: "next" };
    await posts.advancePlan(reference, expected, next);
    const input = (capture(client.send).last()[0] as UpdateCommand).input;
    expect(input.ConditionExpression).toContain("attribute_exists(statusKey)"); expect(input.ConditionExpression).toContain("planning = :expected");
    await posts.advancePlan(reference, next, { ...next, cursor: null, complete: true });
    expect((capture(client.send).last()[0] as UpdateCommand).input.ConditionExpression).toContain("posting.recipientCount = :count");
  });
  it("never acknowledges a corrupt completed planning state", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {}, Item: { posting, planning: { ...initialHistoryPlan(), complete: true } } });
    await expect(posts.plan(reference)).rejects.toBeInstanceOf(StorageError);
  });
});

describe("atomic relationship history", () => {
  const client = mock(DynamoDBDocumentClient), follows = new DynamoFollowDAO(instance(client), "follows", "users", "index", "stories");
  let version: number, count: number, ready: boolean;
  beforeEach(() => {
    reset(client); version = 7; count = 1; ready = true;
    when(client.send(anything())).thenCall(async command => {
      if (command instanceof GetCommand) return { $metadata: {}, Item: command.input.TableName === "users"
        ? { followerCount: count, relationshipVersion: version, audienceHistoryReady: ready }
        : { followerAlias: "@reader", followeeAlias: "@author", createdAt: 1, historyStartVersion: 3 } };
      return { $metadata: {} };
    });
  });
  it("creates an interval in the same transaction as edge, counters and version", async () => {
    await follows.follow({ followerAlias: "@reader", followeeAlias: "@author", createdAt: 100 });
    const writes = (capture(client.send).last()[0] as TransactWriteCommand).input.TransactItems!;
    expect(writes).toHaveLength(4);
    expect(writes[0].Put?.Item?.historyStartVersion).toBe(8);
    expect(writes[2].Update?.ConditionExpression).toContain("#version = :version");
    expect(writes[2].Update?.ExpressionAttributeValues?.[":version"]).toBe(7);
    expect(writes[3].Put?.Item).toEqual({ ...audienceHistoryKey("@author", "@reader", 8), recipientAlias: "@reader", startVersion: 8 });
  });
  it("closes the original interval on unfollow, retaining post-time membership", async () => {
    await follows.unfollow("@reader", "@author");
    const writes = (capture(client.send).last()[0] as TransactWriteCommand).input.TransactItems!;
    expect(writes[3].Update?.Key).toEqual(audienceHistoryKey("@author", "@reader", 3));
    expect(writes[3].Update?.ExpressionAttributeValues).toEqual({ ":recipient": "@reader", ":start": 3, ":end": 8 });
    expect(writes[0].Delete?.ConditionExpression).toContain("attribute_exists");
  });
  it("leaves an old populated graph gated until backfill and enables a previously empty graph", async () => {
    ready = false;
    await follows.follow({ followerAlias: "@reader", followeeAlias: "@author", createdAt: 100 });
    expect((capture(client.send).last()[0] as TransactWriteCommand).input.TransactItems![2].Update?.ExpressionAttributeValues?.[":ready"]).toBe(false);
    count = 0;
    await follows.follow({ followerAlias: "@reader", followeeAlias: "@author", createdAt: 100 });
    expect((capture(client.send).last()[0] as TransactWriteCommand).input.TransactItems![2].Update?.ExpressionAttributeValues?.[":ready"]).toBe(true);
  });
  it("retries only a proven author-version race with fresh conditions", async () => {
    let transactions = 0;
    when(client.send(anything())).thenCall(async command => {
      if (command instanceof GetCommand) return { $metadata: {}, Item: { followerCount: count, relationshipVersion: version, audienceHistoryReady: ready } };
      if (++transactions === 1) { version++; count++; throw cancelled(2); }
      return { $metadata: {} };
    });
    await follows.follow({ followerAlias: "@reader", followeeAlias: "@author", createdAt: 100 });
    expect(transactions).toBe(2);
    expect((capture(client.send).last()[0] as TransactWriteCommand).input.TransactItems![3].Put?.Item?.startVersion).toBe(9);
  });
  it("does not retry a duplicate edge or an uncertain transaction", async () => {
    let transactions = 0;
    when(client.send(anything())).thenCall(async command => {
      if (command instanceof GetCommand) return { $metadata: {}, Item: { followerCount: count, relationshipVersion: version, audienceHistoryReady: ready } };
      transactions++; throw cancelled(0);
    });
    await expect(follows.follow({ followerAlias: "@reader", followeeAlias: "@author", createdAt: 100 })).rejects.toBeInstanceOf(ConflictError);
    expect(transactions).toBe(1);
  });
});

describe("selected historical membership paging", () => {
  const client = mock(DynamoDBDocumentClient), history = new DynamoAudienceHistoryDAO(instance(client), "stories");
  beforeEach(() => reset(client));
  it("selects half-open membership intervals correctly across unfollow and refollow", async () => {
    const rows = [
      { ...audienceHistoryKey("@author", "@a", 0), recipientAlias: "@a", startVersion: 0, endVersion: 2 },
      { ...audienceHistoryKey("@author", "@a", 3), recipientAlias: "@a", startVersion: 3 },
      { ...audienceHistoryKey("@author", "@b", 1), recipientAlias: "@b", startVersion: 1, endVersion: 4 },
      { ...audienceHistoryKey("@author", "@c", 4), recipientAlias: "@c", startVersion: 4 }
    ];
    when(client.send(anything())).thenResolve({ $metadata: {}, Items: rows });
    expect(new Set((await history.page("@author", 2, null)).items)).toEqual(new Set(["@b"]));
    expect(new Set((await history.page("@author", 3, null)).items)).toEqual(new Set(["@a", "@b"]));
    expect(new Set((await history.page("@author", 4, null)).items)).toEqual(new Set(["@a", "@c"]));
    expect((capture(client.send).last()[0] as QueryCommand).input.ConsistentRead).toBe(true);
  });
  it("keeps 100-member chunk boundaries stable across candidate pages and later follow inserts", async () => {
    const rows = Array.from({ length: 205 }, (_, i) => ({ ...audienceHistoryKey("@author", `@r${i}`, 1), recipientAlias: `@r${i}`, startVersion: 1 }));
    when(client.send(anything())).thenCall(async command => {
      const after = command.input.ExclusiveStartKey?.statusKey ?? "";
      const selected = rows.filter(row => row.statusKey > after).sort((a, b) => a.statusKey < b.statusKey ? -1 : 1).slice(0, 7);
      const last = selected.at(-1);
      return { $metadata: {}, Items: selected, LastEvaluatedKey: last && rows.some(row => row.statusKey > last.statusKey) ? { ownerAlias: last.ownerAlias, statusKey: last.statusKey } : undefined };
    });
    const first = await history.page("@author", 1, null); expect(first.items).toHaveLength(100);
    rows.push(...Array.from({ length: 20 }, (_, i) => ({ ...audienceHistoryKey("@author", `@q${i}`, 2), recipientAlias: `@q${i}`, startVersion: 2 })));
    expect(await history.page("@author", 1, null)).toEqual(first);
    const second = await history.page("@author", 1, first.cursor), third = await history.page("@author", 1, second.cursor);
    expect(second.items).toHaveLength(100); expect(third.items).toHaveLength(5); expect(third.cursor).toBeNull();
    expect(new Set([...first.items, ...second.items, ...third.items]).size).toBe(205);
  });
});
