// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, GetCommand, PutCommand, TransactWriteCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { PostingAcceptanceDAO } from "../PostingAcceptanceDAO";
import { postingOutboxKey } from "./DynamoPostingOutboxDAO";
import { PostWorkReference } from "../../queue/PostWorkReference";
import { StoryDAO } from "../StoryDAO";
import { Page, PostingRecord, StoredStatus, TimelinePageRequest } from "../Records";
import { ConflictError, InvalidStorageInputError } from "../Errors";
import { REQUEST_ID_PATTERN } from "../StatusIdentity";
import { conditionalFailure, storageCall } from "./DynamoErrors";
import { statusKey, timelinePage } from "./DynamoTimeline";

export class DynamoStoryDAO implements StoryDAO, PostingAcceptanceDAO {
  constructor(private readonly client: DynamoDBDocumentClient, private readonly table: string,
    private readonly usersTable: string) {}
  async put(status: StoredStatus): Promise<void> {
    const key = statusKey(status);
    await storageCall(() => this.client.send(new PutCommand({
      TableName: this.table, Item: { ownerAlias: status.author.alias, statusKey: key, status },
      ConditionExpression: "attribute_not_exists(statusKey) OR #status = :status",
      ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":status": status }
    })));
  }
  private postingKey(authorAlias: string, requestId: string) {
    if (!REQUEST_ID_PATTERN.test(requestId)) throw new InvalidStorageInputError("Invalid posting request ID");
    return { ownerAlias: authorAlias, statusKey: `!post#${requestId}` };
  }
  async getPost(authorAlias: string, requestId: string): Promise<PostingRecord | null> {
    const key = this.postingKey(authorAlias, requestId);
    const result = await storageCall(() => this.client.send(new GetCommand({
      TableName: this.table, Key: key, ConsistentRead: true
    })));
    return result.Item?.posting as PostingRecord ?? null;
  }
  async beginPost(posting: PostingRecord, relationshipVersion: number, followerCount: number): Promise<void> {
    return this.beginPosting(posting, relationshipVersion, followerCount, false);
  }
  async acceptPost(posting: PostingRecord, relationshipVersion: number, followerCount: number): Promise<void> {
    return this.beginPosting(posting, relationshipVersion, followerCount, true);
  }
  private async beginPosting(posting: PostingRecord, relationshipVersion: number, followerCount: number,
    queued: boolean): Promise<void> {
    const status = posting.status;
    const key = statusKey(status);
    const postingKey = this.postingKey(status.author.alias, posting.requestId);
    if ((queued ? posting.deliveryMode !== "queued" : posting.deliveryMode !== undefined) || posting.delivered !== 0 || posting.recipients.length !== followerCount ||
      !Number.isSafeInteger(relationshipVersion) || relationshipVersion < 0) {
      throw new InvalidStorageInputError("Invalid posting snapshot");
    }
    await storageCall(async () => {
      try {
        await this.client.send(new TransactWriteCommand({ TransactItems: [
          { ConditionCheck: { TableName: this.usersTable, Key: { alias: status.author.alias },
            ConditionExpression: `attribute_exists(alias) AND followerCount = :count AND ${relationshipVersion === 0
              ? "(attribute_not_exists(relationshipVersion) OR relationshipVersion = :version)" : "relationshipVersion = :version"}`,
            ExpressionAttributeValues: { ":count": followerCount, ":version": relationshipVersion } } },
          { Put: { TableName: this.table, Item: { ...postingKey, posting },
            ConditionExpression: "attribute_not_exists(statusKey)" } },
          { Put: { TableName: this.table, Item: { ownerAlias: status.author.alias, statusKey: key, status },
            ConditionExpression: "attribute_not_exists(statusKey)" } },
          ...(queued ? [{ Put: { TableName: this.table, Item: {
            ...postingOutboxKey(PostWorkReference.from({ authorAlias: status.author.alias, requestId: posting.requestId })),
            reference: { authorAlias: status.author.alias, requestId: posting.requestId }
          }, ConditionExpression: "attribute_not_exists(statusKey)" } }] : [])
        ] }));
      } catch (error) {
        if (error instanceof Error && error.name === "TransactionCanceledException" &&
          (error as Error & { CancellationReasons?: { Code?: string }[] }).CancellationReasons?.some(reason => reason.Code === "ConditionalCheckFailed")) {
          throw new ConflictError("Posting intent or audience changed");
        }
        throw error;
      }
    });
  }
  async advancePost(authorAlias: string, requestId: string, expected: number, next: number): Promise<number> {
    if (!Number.isSafeInteger(expected) || expected < 0 || !Number.isSafeInteger(next) || next <= expected || next > expected + 25) {
      throw new InvalidStorageInputError("Invalid posting progress");
    }
    const key = this.postingKey(authorAlias, requestId);
    const advanced = await storageCall(async () => {
      try {
        await this.client.send(new UpdateCommand({ TableName: this.table, Key: key,
          UpdateExpression: "SET posting.delivered = :next",
          ConditionExpression: "attribute_exists(statusKey) AND posting.delivered = :expected AND size(posting.recipients) >= :next",
          ExpressionAttributeValues: { ":expected": expected, ":next": next } }));
        return true;
      } catch (error) { if (conditionalFailure(error)) return false; throw error; }
    });
    if (advanced) return next;
    const current = await this.getPost(authorAlias, requestId);
    if (current && current.delivered >= next && current.delivered <= current.recipients.length) return current.delivered;
    throw new ConflictError("Posting progress changed");
  }
  page(authorAlias: string, page: TimelinePageRequest): Promise<Page<StoredStatus>> {
    return timelinePage(this.client, this.table, "story", authorAlias, page);
  }
}
