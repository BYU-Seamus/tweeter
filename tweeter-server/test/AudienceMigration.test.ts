// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { anything, capture, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { DAOFactory } from "../src/dao/DAOFactory";
import { UserDAO } from "../src/dao/UserDAO";
import { FollowDAO } from "../src/dao/FollowDAO";
import { migrateAudienceHistory } from "../src/admin/MigrateAudienceHistory";

describe("explicit-author audience backfill", () => {
  let client: DynamoDBDocumentClient, factory: DAOFactory, users: UserDAO, follows: FollowDAO;
  const edge = { followerAlias: "@reader", followeeAlias: "@author", createdAt: 1 };
  beforeEach(() => {
    client = mock(DynamoDBDocumentClient); factory = mock<DAOFactory>(); users = mock<UserDAO>(); follows = mock<FollowDAO>();
    when(factory.users()).thenReturn(instance(users)); when(factory.follows()).thenReturn(instance(follows));
    when(users.get("@author")).thenResolve({ profile: { alias: "@author", firstName: "A", lastName: "U", imageUrl: "p" }, passwordHash: "private", followerCount: 1, followeeCount: 0, relationshipVersion: 7 });
    when(follows.followers(anything(), anything())).thenResolve({ items: [edge], cursor: null });
    when(follows.get("@reader", "@author")).thenResolve(edge);
    when(client.send(anything())).thenResolve({ $metadata: {} });
  });
  it("preserves old active members from version zero and marks ready only under the captured count/version", async () => {
    expect(await migrateAudienceHistory("@author", instance(factory), instance(client), "stories", "users")).toBe(1);
    const put = (capture(client.send).first()[0] as PutCommand).input;
    expect(put.Item?.recipientAlias).toBe("@reader"); expect(put.Item?.startVersion).toBe(0);
    expect(put.ConditionExpression).toBe("attribute_not_exists(statusKey)");
    const mark = (capture(client.send).last()[0] as UpdateCommand).input;
    expect(mark.ExpressionAttributeValues).toEqual({ ":ready": true, ":count": 1, ":version": 7 });
    expect(mark.ConditionExpression).toContain("relationshipVersion = :version");
  });
  it("does not mark an incompletely propagated index as ready", async () => {
    when(follows.followers(anything(), anything())).thenResolve({ items: [], cursor: null });
    await expect(migrateAudienceHistory("@author", instance(factory), instance(client), "stories", "users")).rejects.toThrow("converged");
    verify(client.send(anything())).never();
  });
  it("preserves an existing identical interval on rerun", async () => {
    when(client.send(anything())).thenReject(Object.assign(new Error(), { name: "ConditionalCheckFailedException" }))
      .thenResolve({ $metadata: {}, Item: { recipientAlias: "@reader", startVersion: 0 } }).thenResolve({ $metadata: {} });
    expect(await migrateAudienceHistory("@author", instance(factory), instance(client), "stories", "users")).toBe(1);
  });
  it("never reopens an interval closed by a concurrent unfollow", async () => {
    when(client.send(anything())).thenReject(Object.assign(new Error(), { name: "ConditionalCheckFailedException" }))
      .thenResolve({ $metadata: {}, Item: { recipientAlias: "@reader", startVersion: 0, endVersion: 8 } });
    await expect(migrateAudienceHistory("@author", instance(factory), instance(client), "stories", "users")).rejects.toThrow("changed");
  });
});
