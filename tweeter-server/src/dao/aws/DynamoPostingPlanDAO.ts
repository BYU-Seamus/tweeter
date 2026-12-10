// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, GetCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { ConflictError, InvalidStorageInputError, StorageError } from "../Errors";
import { PostingPlanDAO } from "../PostingPlanDAO";
import { AUDIENCE_CHUNK_SIZE, MAX_AUDIENCE_CHUNKS, MAX_PLANNED_RECIPIENTS, PostingPlan } from "../PostingChunks";
import { PostWorkReference } from "../../queue/PostWorkReference";
import { conditionalFailure, storageCall } from "./DynamoErrors";

export class DynamoPostingPlanDAO implements PostingPlanDAO {
  constructor(private readonly client: DynamoDBDocumentClient, private readonly table: string) {}
  private key(reference: PostWorkReference) {
    PostWorkReference.from(reference);
    return { ownerAlias: reference.authorAlias, statusKey: `!post#${reference.requestId}` };
  }
  private progress(nextChunk: number) { return { version: 1, chunkSize: AUDIENCE_CHUNK_SIZE, nextChunk }; }

  async get(reference: PostWorkReference): Promise<PostingPlan | null> {
    const result = await storageCall(() => this.client.send(new GetCommand({ TableName: this.table,
      Key: this.key(reference), ConsistentRead: true })));
    if (!result.Item) return null;
    const { posting, planning } = result.Item;
    if (!posting || posting.requestId !== reference.requestId || posting.status?.author?.alias !== reference.authorAlias ||
      !Array.isArray(posting.recipients) || posting.recipients.length > MAX_PLANNED_RECIPIENTS ||
      (planning !== undefined && (!planning || planning.version !== 1 || planning.chunkSize !== AUDIENCE_CHUNK_SIZE ||
      !Number.isSafeInteger(planning.nextChunk) || planning.nextChunk < 0 || planning.nextChunk > Math.ceil(posting.recipients.length / AUDIENCE_CHUNK_SIZE)))) {
      throw new StorageError("Posting plan is inconsistent");
    }
    return { posting, nextChunk: planning?.nextChunk ?? 0 };
  }

  async advance(reference: PostWorkReference, expected: number, next: number): Promise<number> {
    if (!Number.isSafeInteger(expected) || expected < 0 || next !== expected + 1 || next > MAX_AUDIENCE_CHUNKS) {
      throw new InvalidStorageInputError("Invalid planning progress");
    }
    const key = this.key(reference);
    const advanced = await storageCall(async () => {
      try {
        await this.client.send(new UpdateCommand({ TableName: this.table, Key: key,
          UpdateExpression: "SET planning = :next",
          ConditionExpression: `attribute_exists(statusKey) AND posting.requestId = :request AND size(posting.recipients) > :start AND ${expected === 0
            ? "(attribute_not_exists(planning) OR planning = :expected)" : "planning = :expected"}`,
          ExpressionAttributeValues: { ":next": this.progress(next), ":expected": this.progress(expected),
            ":request": reference.requestId, ":start": (next - 1) * AUDIENCE_CHUNK_SIZE }
        }));
        return true;
      } catch (error) { if (conditionalFailure(error)) return false; throw error; }
    });
    if (advanced) return next;
    const current = await this.get(reference);
    if (current && current.nextChunk >= next && current.nextChunk <= Math.ceil(current.posting.recipients.length / AUDIENCE_CHUNK_SIZE)) return current.nextChunk;
    throw new ConflictError("Posting planning progress changed");
  }
}
