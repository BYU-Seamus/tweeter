// AI-assisted: see AI-ATTRIBUTION.md
import { BatchWriteCommand, DynamoDBDocumentClient, PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { anything, capture, instance, mock, reset, verify, when } from "@typestrong/ts-mockito";
import { DynamoFeedDAO } from "../../src/dao/aws/DynamoFeedDAO";
import { DynamoStoryDAO } from "../../src/dao/aws/DynamoStoryDAO";
import { StoredStatus } from "../../src/dao/Records";
import { decodeCursor, encodeCursor } from "../../src/dao/aws/Pagination";
import { statusKey } from "../../src/dao/aws/DynamoTimeline";

const status: StoredStatus = { id: "0000000000001000#one", timestamp: 1000, post: "Hello", author: {
  alias: "@a", firstName: "A", lastName: "User", imageUrl: "https://image"
} };

describe("stored timelines", () => {
  const client = mock(DynamoDBDocumentClient);
  const pause = jest.fn(async (_ms: number) => {});
  const feeds = new DynamoFeedDAO(instance(client), "feeds", pause, () => 0);
  const stories = new DynamoStoryDAO(instance(client), "stories", "users");
  beforeEach(() => { reset(client); pause.mockClear(); });

  it("uses immutable timestamp identities to order equal-time posts without overwrites", () => {
    const second = { ...status, id: "0000000000001000#two" };
    expect(statusKey(status)).not.toEqual(statusKey(second));
    expect([statusKey({ ...status, id: "0000000000001001#one", timestamp: 1001 }), statusKey(second)]
      .sort().reverse()[0]).toBe("0000000000001001#one");
    expect(() => statusKey({ ...status, timestamp: 1001 })).toThrow("immutable timestamp");
  });

  it("allows identical story retries but conditions writes against changed content", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {} });
    await stories.put(status);
    const input = (capture(client.send).last()[0] as PutCommand).input;
    expect(input.ConditionExpression).toContain("OR #status = :status");
    expect(input.Item).toEqual({ ownerAlias: "@a", statusKey: status.id, status });
  });

  it("queries a stored feed newest first and continues with the complete persisted key", async () => {
    const key = { ownerAlias: "@reader", statusKey: status.id };
    when(client.send(anything())).thenResolve({ $metadata: {}, Items: [{ status }], LastEvaluatedKey: key })
      .thenResolve({ $metadata: {}, Items: [] });
    const first = await feeds.page("@reader", { limit: 10 });
    expect(first.items).toEqual([status]);
    expect(await feeds.page("@reader", { limit: 10, cursor: first.cursor })).toEqual({ items: [], cursor: null });
    const query = (capture(client.send).last()[0] as QueryCommand).input;
    expect(query.ScanIndexForward).toBe(false);
    expect(query.ExclusiveStartKey).toEqual(key);
    expect(query.KeyConditionExpression).toBe("ownerAlias = :owner AND statusKey BETWEEN :first AND :last");
    await expect(stories.page("@reader", { limit: 10, cursor: first.cursor })).rejects.toThrow("cursor");
  });

  it.each(["invalid!", encodeCursor("feed:@a", { ownerAlias: "@other", statusKey: status.id }),
    encodeCursor("feed:@a", { ownerAlias: "@a", statusKey: status.id, extra: "bad" })])
  ("rejects malformed or partition-changing cursors (%s)", cursor => {
    expect(() => decodeCursor(cursor, "feed:@a", ["ownerAlias", "statusKey"], { ownerAlias: "@a" })).toThrow("cursor");
  });

  it.each([0, -1, 101, 1.5, NaN])("rejects invalid page size %s before sending", async limit => {
    await expect(feeds.page("@reader", { limit })).rejects.toThrow("Page size");
    verify(client.send(anything())).never();
  });

  it("chunks over 25 recipients, removes duplicates, and retries only unprocessed rows", async () => {
    const unprocessed = { PutRequest: { Item: { ownerAlias: "@0", statusKey: status.id, status } } };
    when(client.send(anything())).thenResolve({ $metadata: {}, UnprocessedItems: { feeds: [unprocessed] } })
      .thenResolve({ $metadata: {} }).thenResolve({ $metadata: {} });
    const aliases = Array.from({ length: 26 }, (_, i) => `@${i}`);
    await feeds.deliver([...aliases, "@0"], status);
    const writes = [0, 1, 2].map(i => (capture(client.send).byCallIndex(i)[0] as BatchWriteCommand).input.RequestItems!.feeds);
    expect(writes.map(batch => batch.length)).toEqual([25, 1, 1]);
    expect(writes[1]).toEqual([unprocessed]);
    expect(writes[2][0].PutRequest?.Item?.ownerAlias).toBe("@25");
    expect(pause).toHaveBeenCalledWith(50);
  });

  it.each(["ProvisionedThroughputExceededException", "ThrottlingException", "RequestLimitExceeded"])
  ("retries a fully throttled batch without waiting for SQS redelivery (%s)", async name => {
    when(client.send(anything())).thenReject(Object.assign(new Error("throttled"), { name }))
      .thenResolve({ $metadata: {} });
    await feeds.deliver(["@b"], status);
    const first = (capture(client.send).first()[0] as BatchWriteCommand).input;
    const second = (capture(client.send).last()[0] as BatchWriteCommand).input;
    expect(second).toEqual(first);
    expect(pause).toHaveBeenCalledWith(50);
  });

  it("surfaces permanent storage failures without treating them as throttling", async () => {
    when(client.send(anything())).thenReject(Object.assign(new Error("denied"), { name: "AccessDeniedException" }));
    await expect(feeds.deliver(["@b"], status)).rejects.toThrow("Storage operation failed");
    verify(client.send(anything())).once();
    expect(pause).not.toHaveBeenCalled();
  });

  it("reports bounded retry exhaustion rather than acknowledging partial delivery", async () => {
    const pending = { PutRequest: { Item: { ownerAlias: "@b", statusKey: status.id, status } } };
    when(client.send(anything())).thenResolve({ $metadata: {}, UnprocessedItems: { feeds: [pending] } });
    await expect(feeds.deliver(["@b"], status)).rejects.toThrow("retries exhausted");
    verify(client.send(anything())).times(10);
    expect(pause).toHaveBeenCalledTimes(9);
  });

  it("reuses the same delivery keys on retry without sending empty batches", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {} });
    await feeds.deliver([], status);
    verify(client.send(anything())).never();
    await feeds.deliver(["@b"], status);
    await feeds.deliver(["@b"], status);
    const first = (capture(client.send).first()[0] as BatchWriteCommand).input;
    const second = (capture(client.send).last()[0] as BatchWriteCommand).input;
    expect(first).toEqual(second);
  });

  it("continues from an exact status ID and rejects mixed or non-status journal cursors", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {} });
    await stories.page("@a", { limit: 5, afterId: status.id });
    expect((capture(client.send).last()[0] as QueryCommand).input.ExclusiveStartKey).toEqual({ ownerAlias: "@a", statusKey: status.id });
    await expect(stories.page("@a", { limit: 5, afterId: "!post#hidden-journal" })).rejects.toThrow("cursor");
    await expect(stories.page("@a", { limit: 5, afterId: status.id, cursor: "other" })).rejects.toThrow("cursor");
    verify(client.send(anything())).once();
  });

});
