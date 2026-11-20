// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, PutCommand, GetCommand, UpdateCommand, DeleteCommand } from "@aws-sdk/lib-dynamodb";
import { anything, capture, instance, mock, reset, when } from "@typestrong/ts-mockito";
import { DynamoUserDAO } from "../../src/dao/aws/DynamoUserDAO";
import { DynamoSessionDAO } from "../../src/dao/aws/DynamoSessionDAO";
import { ConflictError, StorageError } from "../../src/dao/Errors";

const conditional = Object.assign(new Error("private AWS details"), { name: "ConditionalCheckFailedException" });

describe("account storage invariants", () => {
  const client = mock(DynamoDBDocumentClient);
  const users = new DynamoUserDAO(instance(client), "users");
  const sessions = new DynamoSessionDAO(instance(client), "sessions");
  beforeEach(() => reset(client));

  it("conditionally creates unique aliases and keeps hashes out of public profiles", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {} });
    const profile = { alias: "@a", firstName: "A", lastName: "User", imageUrl: "https://image" };
    await users.create({ profile, passwordHash: "hash", followerCount: 0, followeeCount: 0 });
    const input = (capture(client.send).last()[0] as PutCommand).input;
    expect(input.ConditionExpression).toBe("attribute_not_exists(alias)");
    expect(input.Item!.profile).not.toHaveProperty("passwordHash");
    when(client.send(anything())).thenReject(conditional);
    await expect(users.create({ profile, passwordHash: "hash", followerCount: 0, followeeCount: 0 }))
      .rejects.toBeInstanceOf(ConflictError);
  });

  it("reads missing users as null and strips database keys on reconstruction", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {} }).thenResolve({ $metadata: {}, Item: {
      alias: "@a", profile: { alias: "@a" }, passwordHash: "hash", followerCount: 2, followeeCount: 1
    } });
    expect(await users.get("@missing")).toBeNull();
    expect(await users.get("@a")).toEqual({ profile: { alias: "@a" }, passwordHash: "hash", followerCount: 2, followeeCount: 1 });
  });

  it("converts session expiry from milliseconds to TTL seconds without treating TTL as authorization", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {} });
    await sessions.create({ tokenDigest: "digest", alias: "@a", lastActivity: 1000, expiresAt: 2345 });
    const input = (capture(client.send).last()[0] as PutCommand).input;
    expect(input.Item!.ttl).toBe(3);
    expect(input.Item!.expiresAt).toBe(2345);
    expect(input.Item).not.toHaveProperty("token");
  });

  it("guards refresh against expiration, clock reversal, and shorter expiry", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {} });
    expect(await sessions.refresh("digest", 2000, 4000)).toBe(true);
    const input = (capture(client.send).last()[0] as UpdateCommand).input;
    expect(input.ConditionExpression).toContain("attribute_exists(tokenDigest)");
    expect(input.ConditionExpression).toContain("expiresAt > :now");
    expect(input.ConditionExpression).toContain("lastActivity <= :now");
    expect(input.ConditionExpression).toContain("expiresAt <= :expiry");
    await expect(sessions.refresh("digest", 2000, 2000)).rejects.toThrow("later than activity");
  });

  it.each([undefined, { expiresAt: 2000, lastActivity: 1000 }])("does not resurrect absent/expired sessions (%p)", async (Item) => {
    when(client.send(anything())).thenReject(conditional).thenResolve({ $metadata: {}, Item });
    expect(await sessions.refresh("digest", 2000, 4000)).toBe(false);
    const read = (capture(client.send).last()[0] as GetCommand).input;
    expect(read.ConsistentRead).toBe(true);
  });

  it("accepts an already advanced session without rolling its activity back", async () => {
    when(client.send(anything())).thenReject(conditional).thenResolve({ $metadata: {}, Item: {
      alias: "@a", lastActivity: 2500, expiresAt: 4500
    } });
    expect(await sessions.refresh("digest", 2000, 4000)).toBe(true);
  });

  it("deletes only the requested session and masks unexpected AWS errors", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {} });
    await sessions.delete("digest");
    expect(((capture(client.send).last()[0] as DeleteCommand).input).Key).toEqual({ tokenDigest: "digest" });
    when(client.send(anything())).thenReject(new Error("sensitive table ARN"));
    await expect(users.get("@a")).rejects.toEqual(new StorageError("Storage operation failed"));
  });

  it("preserves the inbound relationship version for transactional audience snapshots", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {}, Item: {
      alias: "@a", profile: { alias: "@a" }, passwordHash: "hash", followerCount: 2, followeeCount: 1, relationshipVersion: 7
    } });
    expect((await users.get("@a"))?.relationshipVersion).toBe(7);
  });

});
