// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, GetCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { ConflictError, InvalidStorageInputError, StorageError } from "../Errors";
import { FeedChunkDAO } from "../FeedChunkDAO";
import { FeedChunk, validateFeedChunk } from "../PostingChunks";
import { FeedChunkReference } from "../../queue/FeedChunkReference";
import { conditionalFailure, storageCall } from "./DynamoErrors";

export class DynamoFeedChunkDAO implements FeedChunkDAO {
  constructor(private readonly client: DynamoDBDocumentClient, private readonly table: string) {}
  private key(reference: FeedChunkReference) {
    FeedChunkReference.from(reference);
    return { ownerAlias: reference.authorAlias, statusKey: `!feedchunk#${reference.requestId}#${String(reference.chunkIndex).padStart(3, "0")}` };
  }

  async prepare(reference: FeedChunkReference, chunk: FeedChunk): Promise<void> {
    const key = this.key(reference);
    validateFeedChunk(reference.authorAlias, chunk);
    await storageCall(() => this.client.send(new UpdateCommand({ TableName: this.table, Key: key,
      UpdateExpression: "SET audience = if_not_exists(audience, :audience), delivered = if_not_exists(delivered, :delivered)",
      ConditionExpression: "attribute_not_exists(statusKey) OR (audience = :audience AND attribute_exists(delivered))",
      ExpressionAttributeValues: { ":audience": { status: chunk.status, recipients: chunk.recipients }, ":delivered": chunk.delivered }
    })));
  }

  async get(reference: FeedChunkReference): Promise<FeedChunk | null> {
    const result = await storageCall(() => this.client.send(new GetCommand({ TableName: this.table,
      Key: this.key(reference), ConsistentRead: true })));
    if (!result.Item) return null;
    const chunk = { ...result.Item.audience, delivered: result.Item.delivered } as FeedChunk;
    try { validateFeedChunk(reference.authorAlias, chunk); }
    catch { throw new StorageError("Stored feed chunk is inconsistent"); }
    return chunk;
  }

  async advance(reference: FeedChunkReference, expected: number, next: number): Promise<number> {
    if (!Number.isSafeInteger(expected) || expected < 0 || !Number.isSafeInteger(next) || next <= expected || next > expected + 25) {
      throw new InvalidStorageInputError("Invalid feed chunk progress");
    }
    const key = this.key(reference);
    const advanced = await storageCall(async () => {
      try {
        await this.client.send(new UpdateCommand({ TableName: this.table, Key: key,
          UpdateExpression: "SET delivered = :next",
          ConditionExpression: "attribute_exists(statusKey) AND delivered = :expected AND size(audience.recipients) >= :next",
          ExpressionAttributeValues: { ":expected": expected, ":next": next }
        }));
        return true;
      } catch (error) { if (conditionalFailure(error)) return false; throw error; }
    });
    if (advanced) return next;
    const current = await this.get(reference);
    if (current && current.delivered >= next) return current.delivered;
    throw new ConflictError("Feed chunk progress changed");
  }
}
