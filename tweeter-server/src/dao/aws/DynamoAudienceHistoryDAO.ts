// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { AudienceHistoryDAO } from "../AsyncPostingDAO";
import { InvalidStorageInputError, StorageError } from "../Errors";
import { Page } from "../Records";
import { decodeCursor, encodeCursor } from "./Pagination";
import { storageCall } from "./DynamoErrors";

export function audienceOwner(author: string): string { return `!audience#${Buffer.from(author).toString("base64url")}`; }
export function audienceHistoryKey(author: string, follower: string, start: number) {
  return { ownerAlias: audienceOwner(author), statusKey: `!member#${Buffer.from(follower).toString("base64url")}#${String(start).padStart(16, "0")}` };
}

export class DynamoAudienceHistoryDAO implements AudienceHistoryDAO {
  constructor(private readonly client: DynamoDBDocumentClient, private readonly table: string) {}
  async page(authorAlias: string, version: number, cursor: string | null, beforeQuery: () => void = () => {}): Promise<Page<string>> {
    if (!Number.isSafeInteger(version) || version < 0) throw new InvalidStorageInputError("Invalid audience version");
    const ownerAlias = audienceOwner(authorAlias), scope = `audience:${authorAlias}:${version}`;
    let key = decodeCursor(cursor, scope, ["ownerAlias", "statusKey"], { ownerAlias });
    if (key && !key.statusKey.startsWith("!member#")) throw new InvalidStorageInputError("Invalid audience cursor");
    const items: string[] = [];
    do {
      beforeQuery();
      const result = await storageCall(() => this.client.send(new QueryCommand({ TableName: this.table,
        KeyConditionExpression: "ownerAlias = :owner AND begins_with(statusKey, :member)",
        ExpressionAttributeValues: { ":owner": ownerAlias, ":member": "!member#" },
        ConsistentRead: true, Limit: 100, ExclusiveStartKey: key
      })));
      for (const row of result.Items ?? []) {
        if (typeof row.recipientAlias !== "string" || !Number.isSafeInteger(row.startVersion) || row.startVersion < 0 ||
          (row.endVersion !== undefined && (!Number.isSafeInteger(row.endVersion) || row.endVersion <= row.startVersion)) ||
          row.ownerAlias !== ownerAlias || row.statusKey !== audienceHistoryKey(authorAlias, row.recipientAlias, row.startVersion).statusKey) {
          throw new StorageError("Audience history is inconsistent");
        }
        key = { ownerAlias, statusKey: row.statusKey };
        if (row.startVersion <= version && (row.endVersion === undefined || row.endVersion > version)) {
          items.push(row.recipientAlias);
          // Do not use the last evaluated candidate: concurrent future follows must not change chunk boundaries.
          if (items.length === 100) return { items, cursor: encodeCursor(scope, key) };
        }
      }
      key = result.LastEvaluatedKey as Record<string, string> | undefined;
    } while (key);
    return { items, cursor: null };
  }
}
