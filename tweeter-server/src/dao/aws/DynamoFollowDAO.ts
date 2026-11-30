// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, GetCommand, QueryCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { ConflictError, InvalidStorageInputError } from "../Errors";
import { FollowDAO, FollowPageRequest } from "../FollowDAO";
import { FollowRecord, Page } from "../Records";
import { storageCall } from "./DynamoErrors";
import { decodeCursor, encodeCursor, pageLimit } from "./Pagination";

export class DynamoFollowDAO implements FollowDAO {
  constructor(private readonly client: DynamoDBDocumentClient, private readonly table: string,
    private readonly usersTable: string, private readonly inverseIndex: string) {}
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
    const counter = (alias: string, field: string) => ({ Update: {
      TableName: this.usersTable, Key: { alias },
      UpdateExpression: "ADD #count :delta" + (field === "followerCount" ? ", #version :one" : ""),
      ConditionExpression: "attribute_exists(alias)" + (delta < 0 ? " AND #count >= :one" : ""),
      ExpressionAttributeNames: { "#count": field, ...(field === "followerCount" ? { "#version": "relationshipVersion" } : {}) },
      ExpressionAttributeValues: delta < 0 || field === "followerCount" ? { ":delta": delta, ":one": 1 } : { ":delta": delta }
    } });
    const edge = relationship ? { Put: {
      TableName: this.table, Item: relationship,
      ConditionExpression: "attribute_not_exists(followerAlias)"
    } } : { Delete: {
      TableName: this.table, Key: { followerAlias, followeeAlias },
      ConditionExpression: "attribute_exists(followerAlias)"
    } };
    await storageCall(async () => {
      try {
        await this.client.send(new TransactWriteCommand({ TransactItems: [edge,
          counter(followerAlias, "followeeCount"), counter(followeeAlias, "followerCount")
        ] }));
      } catch (error) {
        if (error instanceof Error && error.name === "TransactionCanceledException" &&
          (error as Error & { CancellationReasons?: { Code?: string }[] }).CancellationReasons
            ?.some(reason => reason.Code === "ConditionalCheckFailed")) {
          throw new ConflictError("Relationship or account counters changed");
        }
        throw error;
      }
    });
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
