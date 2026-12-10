// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, GetCommand, QueryCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { anything, capture, instance, mock, reset, verify, when } from "@typestrong/ts-mockito";
import { DynamoFollowDAO } from "../../src/dao/aws/DynamoFollowDAO";
import { ConflictError, InvalidStorageInputError, StorageError } from "../../src/dao/Errors";

describe("relationship storage", () => {
  const client = mock(DynamoDBDocumentClient);
  const dao = new DynamoFollowDAO(instance(client), "follows", "users", "followers-index", "stories");
  beforeEach(() => reset(client));

  it("changes the edge and both directional counts in one conditional transaction", async () => {
    let count = 1, version = 7;
    when(client.send(anything())).thenCall(async command => {
      if (command instanceof GetCommand) return { $metadata: {}, Item: command.input.TableName === "users"
        ? { followerCount: count, relationshipVersion: version, audienceHistoryReady: true }
        : { followerAlias: "@a", followeeAlias: "@b", createdAt: 1, historyStartVersion: 8 } };
      const delta = command.input.TransactItems[2].Update.ExpressionAttributeValues[":delta"];
      count += delta; version++; return { $metadata: {} };
    });
    await dao.follow({ followerAlias: "@a", followeeAlias: "@b", createdAt: 1 });
    const writes = (capture(client.send).last()[0] as TransactWriteCommand).input.TransactItems!;
    expect(writes).toHaveLength(4);
    expect(writes[0].Put?.ConditionExpression).toBe("attribute_not_exists(followerAlias)");
    expect(writes[1].Update?.Key).toEqual({ alias: "@a" });
    expect(writes[1].Update?.ExpressionAttributeNames).toEqual({ "#count": "followeeCount" });
    expect(writes[2].Update?.Key).toEqual({ alias: "@b" });
    expect(writes[2].Update?.ExpressionAttributeNames).toEqual({ "#count": "followerCount", "#version": "relationshipVersion" });
    expect(writes[2].Update?.UpdateExpression).toContain("#version :one");
    expect(writes[2].Update?.ExpressionAttributeValues?.[":one"]).toBe(1);
    expect(writes[1].Update?.ConditionExpression).toContain("attribute_exists(alias)");
    expect(writes[2].Update?.ConditionExpression).toContain("attribute_exists(alias)");
    expect(writes[3].Put?.Item?.startVersion).toBe(8);
    await dao.unfollow("@a", "@b");
    const removed = (capture(client.send).last()[0] as TransactWriteCommand).input.TransactItems!;
    expect(removed[0].Delete?.ConditionExpression).toBe("attribute_exists(followerAlias)");
    expect(removed[1].Update?.ConditionExpression).toContain("#count >= :one");
    expect(removed[2].Update?.ConditionExpression).toContain("#count = :count");
    expect(removed[2].Update?.ExpressionAttributeValues?.[":delta"]).toBe(-1);
    expect(removed[2].Update?.UpdateExpression).toContain("#version :one");
    expect(removed[2].Update?.ExpressionAttributeValues?.[":one"]).toBe(1);
  });

  it("rejects self-follow before sending a transaction", async () => {
    await expect(dao.follow({ followerAlias: "@a", followeeAlias: "@a", createdAt: 1 })).rejects.toThrow("yourself");
    verify(client.send(anything())).never();
  });

  it("distinguishes condition conflicts from storage outages", async () => {
    const cancelled = Object.assign(new Error("private detail"), {
      name: "TransactionCanceledException", CancellationReasons: [{ Code: "ConditionalCheckFailed" }]
    });
    when(client.send(anything())).thenCall(async command => {
      if (command instanceof GetCommand) return { $metadata: {}, Item: command.input.TableName === "users"
        ? { followerCount: 1, relationshipVersion: 7, audienceHistoryReady: true }
        : { followerAlias: "@a", followeeAlias: "@b", createdAt: 1 } };
      throw cancelled;
    });
    await expect(dao.unfollow("@a", "@b")).rejects.toBeInstanceOf(ConflictError);
    cancelled.CancellationReasons = [{ Code: "ProvisionedThroughputExceeded" }];
    await expect(dao.unfollow("@a", "@b")).rejects.toBeInstanceOf(StorageError);
  });

  it("continues inverse-index queries and rejects cross-owner/direction cursors", async () => {
    const edge = { followerAlias: "@a", followeeAlias: "@b", createdAt: 1 };
    const key = { followerAlias: "@a", followeeAlias: "@b" };
    when(client.send(anything())).thenResolve({ $metadata: {}, Items: [edge], LastEvaluatedKey: key })
      .thenResolve({ $metadata: {}, Items: [] });
    const first = await dao.followers("@b", { limit: 1 });
    expect(first.items).toEqual([edge]);
    const last = await dao.followers("@b", { limit: 1, cursor: first.cursor });
    expect(last).toEqual({ items: [], cursor: null });
    const query = (capture(client.send).last()[0] as QueryCommand).input;
    expect(query.IndexName).toBe("followers-index");
    expect(query.ConsistentRead).toBe(false);
    expect(query.ExclusiveStartKey).toEqual(key);
    await expect(dao.followers("@other", { limit: 1, cursor: first.cursor })).rejects.toThrow("cursor");
    await expect(dao.followees("@b", { limit: 1, cursor: first.cursor })).rejects.toThrow("cursor");
    verify(client.send(anything())).twice();
  });

  it("uses the base partition with strong consistency for followees", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {} });
    expect(await dao.followees("@a", { limit: 10 })).toEqual({ items: [], cursor: null });
    const query = (capture(client.send).last()[0] as QueryCommand).input;
    expect(query.IndexName).toBeUndefined();
    expect(query.ConsistentRead).toBe(true);
    expect(query.ExpressionAttributeNames).toEqual({ "#owner": "followerAlias" });
  });

  it("reads a directional edge consistently, including a missing relationship", async () => {
    const edge = { followerAlias: "@a", followeeAlias: "@b", createdAt: 1 };
    when(client.send(anything())).thenResolve({ $metadata: {}, Item: edge }).thenResolve({ $metadata: {} });
    expect(await dao.get("@a", "@b")).toEqual(edge);
    const command = capture(client.send).last()[0] as GetCommand;
    expect(command.input).toEqual({ TableName: "follows", Key: { followerAlias: "@a", followeeAlias: "@b" }, ConsistentRead: true });
    expect(await dao.get("@b", "@a")).toBeNull();
  });

  it("rejects self-unfollow before sending a transaction", async () => {
    await expect(dao.unfollow("@a", "@a")).rejects.toBeInstanceOf(InvalidStorageInputError);
    verify(client.send(anything())).never();
  });

  it.each(["followers", "followees"] as const)("%s derives the exact continuation key from the owner and other alias", async direction => {
    when(client.send(anything())).thenResolve({ $metadata: {}, Items: [] });
    expect(await dao[direction]("@owner", { limit: 5, afterAlias: "@last" })).toEqual({ items: [], cursor: null });
    const query = (capture(client.send).last()[0] as QueryCommand).input;
    expect(query.ExclusiveStartKey).toEqual(direction === "followers"
      ? { followeeAlias: "@owner", followerAlias: "@last" }
      : { followerAlias: "@owner", followeeAlias: "@last" });
    expect(query.ConsistentRead).toBe(direction === "followees");
    expect(query.FilterExpression).toBeUndefined();
    expect(query.Limit).toBe(5);
  });

  it.each(["", " ", "x".repeat(101), 123])("rejects invalid alias continuation %s before querying", async afterAlias => {
    await expect(dao.followers("@owner", { limit: 5, afterAlias: afterAlias as string })).rejects.toBeInstanceOf(InvalidStorageInputError);
    verify(client.send(anything())).never();
  });

  it("rejects ambiguous alias and opaque continuation inputs", async () => {
    await expect(dao.followers("@owner", { limit: 5, afterAlias: "@last", cursor: "cursor" })).rejects.toBeInstanceOf(InvalidStorageInputError);
    verify(client.send(anything())).never();
  });

});
