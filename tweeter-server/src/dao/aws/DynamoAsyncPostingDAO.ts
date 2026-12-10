// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, GetCommand, TransactWriteCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { AsyncPostingDAO, HistoryPosting, HistoryPlan, SavedPosting, initialHistoryPlan } from "../AsyncPostingDAO";
import { ConflictError, InvalidStorageInputError, StorageError } from "../Errors";
import { PostWorkReference } from "../../queue/PostWorkReference";
import { statusKey } from "../StatusIdentity";
import { postingOutboxKey } from "./DynamoPostingOutboxDAO";
import { storageCall } from "./DynamoErrors";

export class DynamoAsyncPostingDAO implements AsyncPostingDAO {
  constructor(private readonly client: DynamoDBDocumentClient, private readonly table: string, private readonly usersTable: string) {}
  private key(reference: PostWorkReference) {
    PostWorkReference.from(reference);
    return { ownerAlias: reference.authorAlias, statusKey: `!post#${reference.requestId}` };
  }
  async get(reference: PostWorkReference): Promise<SavedPosting | null> {
    const result = await storageCall(() => this.client.send(new GetCommand({ TableName: this.table, Key: this.key(reference), ConsistentRead: true })));
    const saved = result.Item?.posting as SavedPosting | undefined;
    if (saved && (saved.requestId !== reference.requestId || saved.status?.author?.alias !== reference.authorAlias)) throw new StorageError("Posting identity is inconsistent");
    return saved ?? null;
  }
  async accept(posting: HistoryPosting): Promise<void> {
    const reference = PostWorkReference.from({ authorAlias: posting.status.author.alias, requestId: posting.requestId });
    const id = statusKey(posting.status);
    if (posting.deliveryMode !== "history" || !Number.isSafeInteger(posting.audienceVersion) || posting.audienceVersion < 0 ||
      !Number.isSafeInteger(posting.recipientCount) || posting.recipientCount < 0 || posting.recipientCount > 10000) throw new InvalidStorageInputError("Invalid accepted audience");
    await storageCall(async () => {
      try {
        await this.client.send(new TransactWriteCommand({ TransactItems: [
          { ConditionCheck: { TableName: this.usersTable, Key: { alias: reference.authorAlias },
            ConditionExpression: `attribute_exists(alias) AND followerCount = :count AND (audienceHistoryReady = :ready OR followerCount = :zero) AND ${posting.audienceVersion === 0
              ? "(attribute_not_exists(relationshipVersion) OR relationshipVersion = :version)" : "relationshipVersion = :version"}`,
            ExpressionAttributeValues: { ":count": posting.recipientCount, ":version": posting.audienceVersion, ":ready": true, ":zero": 0 } } },
          { Put: { TableName: this.table, Item: { ...this.key(reference), posting }, ConditionExpression: "attribute_not_exists(statusKey)" } },
          { Put: { TableName: this.table, Item: { ownerAlias: reference.authorAlias, statusKey: id, status: posting.status }, ConditionExpression: "attribute_not_exists(statusKey)" } },
          { Put: { TableName: this.table, Item: { ...postingOutboxKey(reference), reference: { ...reference } }, ConditionExpression: "attribute_not_exists(statusKey)" } }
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
  async plan(reference: PostWorkReference): Promise<HistoryPlan> {
    const result = await storageCall(() => this.client.send(new GetCommand({ TableName: this.table, Key: this.key(reference), ConsistentRead: true })));
    if (!result.Item?.posting || result.Item.posting.deliveryMode !== "history") throw new StorageError("History posting is missing");
    const plan = result.Item.planning ?? initialHistoryPlan();
    if (plan.version !== 2 || !Number.isSafeInteger(plan.nextChunk) || plan.nextChunk < 0 || plan.nextChunk > 100 ||
      !Number.isSafeInteger(plan.plannedRecipients) || plan.plannedRecipients < 0 || plan.plannedRecipients > result.Item.posting.recipientCount ||
      plan.nextChunk !== Math.ceil(plan.plannedRecipients / 100) || (plan.complete && plan.cursor !== null) ||
      typeof plan.complete !== "boolean" || (plan.complete && plan.plannedRecipients !== result.Item.posting.recipientCount) ||
      (plan.cursor !== null && (typeof plan.cursor !== "string" || !plan.cursor))) throw new StorageError("History planning progress is inconsistent");
    return plan;
  }
  async advancePlan(reference: PostWorkReference, expected: HistoryPlan, next: HistoryPlan): Promise<void> {
    if (expected.complete || next.version !== 2 || expected.version !== 2 || !Number.isSafeInteger(next.nextChunk) || !Number.isSafeInteger(next.plannedRecipients) ||
      next.nextChunk > 100 || next.plannedRecipients < expected.plannedRecipients || next.plannedRecipients > expected.plannedRecipients + 100 ||
      next.nextChunk < expected.nextChunk || next.nextChunk > expected.nextChunk + 1 || next.complete !== (next.cursor === null)) throw new InvalidStorageInputError("Invalid history planning progress");
    await storageCall(() => this.client.send(new UpdateCommand({ TableName: this.table, Key: this.key(reference),
      UpdateExpression: "SET planning = :next",
      ConditionExpression: `attribute_exists(statusKey) AND posting.deliveryMode = :mode AND posting.recipientCount ${next.complete ? "=" : ">="} :count AND ${expected.nextChunk === 0 && expected.plannedRecipients === 0 && expected.cursor === null && !expected.complete
        ? "(attribute_not_exists(planning) OR planning = :expected)" : "planning = :expected"}`,
      ExpressionAttributeValues: { ":mode": "history", ":next": next, ":expected": expected, ":count": next.plannedRecipients }
    })));
  }
}
