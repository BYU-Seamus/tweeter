// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, GetCommand, QueryCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { ConflictError, InvalidStorageInputError } from "../Errors";
import { FollowDAO, FollowPageRequest } from "../FollowDAO";
import { FollowRecord, Page } from "../Records";
import { storageCall } from "./DynamoErrors";
import { audienceHistoryKey } from "./DynamoAudienceHistoryDAO";
import { decodeCursor, encodeCursor, pageLimit } from "./Pagination";

export class DynamoFollowDAO implements FollowDAO {
  constructor(private readonly client: DynamoDBDocumentClient, private readonly table: string,
    private readonly usersTable: string, private readonly inverseIndex: string, private readonly historyTable: string) {}
  async follow(relationship: FollowRecord): Promise<void> {
    if (relationship.followerAlias === relationship.followeeAlias) throw new InvalidStorageInputError("Cannot follow yourself");
    await this.change(relationship.followerAlias, relationship.followeeAlias, relationship);
  }
  async unfollow(followerAlias: string, followeeAlias: string): Promise<void> {
    if (followerAlias === followeeAlias) throw new InvalidStorageInputError("Cannot unfollow yourself");
    await this.change(followerAlias, followeeAlias);
  }
  private async change(followerAlias: string, followeeAlias: string, relationship?: FollowRecord): Promise<void> {
    const delta = relationship ? 1 : -1;
    for (let attempt = 0; attempt < 4; attempt++) {
      const result = await storageCall(() => this.client.send(new GetCommand({ TableName: this.usersTable,
        Key: { alias: followeeAlias }, ConsistentRead: true })));
      const target = result.Item, version = target?.relationshipVersion ?? 0;
      if (!target || !Number.isSafeInteger(version) || version < 0 || version >= Number.MAX_SAFE_INTEGER ||
        !Number.isSafeInteger(target.followerCount) || target.followerCount < 0 || (delta < 0 && target.followerCount < 1)) throw new ConflictError("Relationship or account counters changed");
      const old = relationship ? null : await this.get(followerAlias, followeeAlias);
      if (!relationship && !old) throw new ConflictError("Relationship no longer exists");
      const start = relationship ? version + 1 : old!.historyStartVersion ?? 0;
      if (!Number.isSafeInteger(start) || start < 0 || (!relationship && start > version)) throw new ConflictError("Relationship history is inconsistent");
      const historyKey = audienceHistoryKey(followeeAlias, followerAlias, start);
      const edge = relationship ? { Put: { TableName: this.table,
        Item: { ...relationship, historyStartVersion: start }, ConditionExpression: "attribute_not_exists(followerAlias)" } }
        : { Delete: { TableName: this.table, Key: { followerAlias, followeeAlias }, ConditionExpression: "attribute_exists(followerAlias)" } };
      const history = relationship ? { Put: { TableName: this.historyTable, Item: { ...historyKey, recipientAlias: followerAlias, startVersion: start },
        ConditionExpression: "attribute_not_exists(statusKey)" } }
        : { Update: { TableName: this.historyTable, Key: historyKey,
          UpdateExpression: "SET recipientAlias = :recipient, startVersion = if_not_exists(startVersion, :start), endVersion = :end",
          // Deliberate closed-interval upsert for retained legacy edges, guarded by the real edge delete in this transaction.
          ConditionExpression: "attribute_not_exists(statusKey) OR (recipientAlias = :recipient AND startVersion = :start AND attribute_not_exists(endVersion))",
          ExpressionAttributeValues: { ":recipient": followerAlias, ":start": start, ":end": version + 1 } } };
      try {
        await storageCall(async () => {
          try {
            await this.client.send(new TransactWriteCommand({ TransactItems: [edge,
              { Update: { TableName: this.usersTable, Key: { alias: followerAlias }, UpdateExpression: "ADD #count :delta",
                ConditionExpression: "attribute_exists(alias)" + (delta < 0 ? " AND #count >= :one" : ""),
                ExpressionAttributeNames: { "#count": "followeeCount" },
                ExpressionAttributeValues: { ":delta": delta, ...(delta < 0 ? { ":one": 1 } : {}) } } },
              { Update: { TableName: this.usersTable, Key: { alias: followeeAlias },
                UpdateExpression: "SET audienceHistoryReady = :ready ADD #count :delta, #version :one",
                ConditionExpression: `attribute_exists(alias) AND #count = :count AND ${version === 0
                  ? "(attribute_not_exists(#version) OR #version = :version)" : "#version = :version"}`,
                ExpressionAttributeNames: { "#count": "followerCount", "#version": "relationshipVersion" },
                ExpressionAttributeValues: { ":count": target.followerCount, ":version": version, ":delta": delta, ":one": 1,
                  ":ready": target.audienceHistoryReady === true || target.followerCount === 0 || target.followerCount + delta === 0 } } }, history
            ] }));
          } catch (error) {
            const reasons = error instanceof Error && error.name === "TransactionCanceledException"
              ? (error as Error & { CancellationReasons?: { Code?: string }[] }).CancellationReasons : undefined;
            if (reasons?.some(reason => reason.Code === "ConditionalCheckFailed")) {
              if (reasons[2]?.Code === "ConditionalCheckFailed" && !reasons.some((reason, index) => index !== 2 && reason.Code === "ConditionalCheckFailed")) {
                throw new AudienceVersionRace();
              }
              throw new ConflictError("Relationship or account counters changed");
            }
            throw error;
          }
        });
        return;
      } catch (error) {
        // storageCall preserves only domain errors; the dedicated race type is a ConflictError.
        if (!(error instanceof AudienceVersionRace)) throw error;
      }
    }
    throw new ConflictError("Followers are changing. Retry the relationship change");
  }
  async get(followerAlias: string, followeeAlias: string): Promise<FollowRecord | null> {
    const result = await storageCall(() => this.client.send(new GetCommand({
      TableName: this.table, Key: { followerAlias, followeeAlias }, ConsistentRead: true
    })));
    return result.Item ? result.Item as FollowRecord : null;
  }
  followers(alias: string, page: FollowPageRequest): Promise<Page<FollowRecord>> {
    return this.query(alias, page, true);
  }
  followees(alias: string, page: FollowPageRequest): Promise<Page<FollowRecord>> {
    return this.query(alias, page, false);
  }
  private async query(alias: string, page: FollowPageRequest, inverse: boolean): Promise<Page<FollowRecord>> {
    const limit = pageLimit(page);
    const partition = inverse ? "followeeAlias" : "followerAlias";
    const scope = `${inverse ? "followers" : "followees"}:${alias}`;
    let key: Record<string, string> | undefined;
    if (page.afterAlias != null) {
      if (page.cursor != null || typeof page.afterAlias !== "string" || !page.afterAlias.trim() ||
        Buffer.byteLength(page.afterAlias, "utf8") > 100) {
        throw new InvalidStorageInputError("Invalid relationship continuation");
      }
      // The service supplies domain aliases; only this adapter knows storage keys.
      key = { [partition]: alias, [inverse ? "followerAlias" : "followeeAlias"]: page.afterAlias };
    } else key = decodeCursor(page.cursor, scope, ["followerAlias", "followeeAlias"], { [partition]: alias });
    const result = await storageCall(() => this.client.send(new QueryCommand({
      TableName: this.table, IndexName: inverse ? this.inverseIndex : undefined,
      KeyConditionExpression: "#owner = :alias", ExpressionAttributeNames: { "#owner": partition },
      ExpressionAttributeValues: { ":alias": alias }, Limit: limit, ExclusiveStartKey: key,
      ConsistentRead: !inverse
    })));
    return { items: (result.Items ?? []) as FollowRecord[], cursor: encodeCursor(scope, result.LastEvaluatedKey) };
  }
}

class AudienceVersionRace extends ConflictError {}
