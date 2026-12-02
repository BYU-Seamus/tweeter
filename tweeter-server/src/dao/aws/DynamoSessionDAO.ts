// AI-assisted: see AI-ATTRIBUTION.md
import { DeleteCommand, DynamoDBDocumentClient, GetCommand, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { SessionDAO } from "../SessionDAO";
import { SessionRecord } from "../Records";
import { InvalidStorageInputError } from "../Errors";
import { conditionalFailure, storageCall } from "./DynamoErrors";

export class DynamoSessionDAO implements SessionDAO {
  constructor(private readonly client: DynamoDBDocumentClient, private readonly table: string) {}
  async create(session: SessionRecord): Promise<void> {
    await storageCall(() => this.client.send(new PutCommand({
      TableName: this.table, Item: { ...session, ttl: Math.ceil(session.expiresAt / 1000) },
      ConditionExpression: "attribute_not_exists(tokenDigest)"
    })));
  }
  async get(tokenDigest: string): Promise<SessionRecord | null> {
    const result = await storageCall(() => this.client.send(new GetCommand({
      TableName: this.table, Key: { tokenDigest }, ConsistentRead: true
    })));
    if (!result.Item) return null;
    const { alias, lastActivity, expiresAt } = result.Item;
    return { tokenDigest, alias, lastActivity, expiresAt } as SessionRecord;
  }
  async refresh(tokenDigest: string, now: number, expiresAt: number): Promise<boolean> {
    if (!Number.isFinite(now) || !Number.isFinite(expiresAt) || expiresAt <= now) {
      throw new InvalidStorageInputError("Session expiry must be later than activity");
    }
    const updated = await storageCall(async () => {
      try {
        await this.client.send(new UpdateCommand({
          TableName: this.table, Key: { tokenDigest },
          UpdateExpression: "SET lastActivity = :now, expiresAt = :expiry, #ttl = :ttl",
          ConditionExpression: "attribute_exists(tokenDigest) AND expiresAt > :now AND lastActivity <= :now AND expiresAt <= :expiry",
          ExpressionAttributeNames: { "#ttl": "ttl" },
          ExpressionAttributeValues: { ":now": now, ":expiry": expiresAt, ":ttl": Math.ceil(expiresAt / 1000) }
        }));
        return true;
      } catch (error) {
        if (conditionalFailure(error)) return false;
        throw error;
      }
    });
    if (updated) return true;
    // A concurrent request may already have advanced activity. Strongly read it;
    // absent/expired tokens still fail, and no path writes them back into existence.
    const current = await this.get(tokenDigest);
    return current !== null && current.expiresAt > now &&
      (current.lastActivity > now || current.expiresAt > expiresAt);
  }
  async delete(tokenDigest: string): Promise<void> {
    await storageCall(() => this.client.send(new DeleteCommand({ TableName: this.table, Key: { tokenDigest } })));
  }
}
