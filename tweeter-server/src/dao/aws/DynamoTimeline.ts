// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { InvalidStorageInputError } from "../Errors";
import { Page, PageRequest, StoredStatus } from "../Records";
import { storageCall } from "./DynamoErrors";
import { decodeCursor, encodeCursor, pageLimit } from "./Pagination";

/** IDs include a server timestamp plus random suffix, so identity also defines total ordering. */
export function statusKey(status: StoredStatus): string {
  if (!Number.isSafeInteger(status.timestamp) || status.timestamp < 0 ||
    !/^\d{16}#[A-Za-z0-9_-]{1,100}$/.test(status.id) ||
    status.id.slice(0, 16) !== String(status.timestamp).padStart(16, "0")) {
    throw new InvalidStorageInputError("Status ID must contain its immutable timestamp and unique suffix");
  }
  return status.id;
}
export async function timelinePage(client: DynamoDBDocumentClient, table: string,
  kind: "story" | "feed", ownerAlias: string, page: PageRequest): Promise<Page<StoredStatus>> {
  const limit = pageLimit(page);
  const scope = `${kind}:${ownerAlias}`;
  const key = decodeCursor(page.cursor, scope, ["ownerAlias", "statusKey"], { ownerAlias });
  if (key && !/^\d{16}#[A-Za-z0-9_-]{1,100}$/.test(key.statusKey)) throw new InvalidStorageInputError("Invalid status cursor");
  const result = await storageCall(() => client.send(new QueryCommand({
    TableName: table, KeyConditionExpression: "ownerAlias = :owner", ExpressionAttributeValues: { ":owner": ownerAlias },
    ScanIndexForward: false, ConsistentRead: true, Limit: limit, ExclusiveStartKey: key
  })));
  return { items: (result.Items ?? []).map(item => item.status as StoredStatus),
    cursor: encodeCursor(scope, result.LastEvaluatedKey) };
}
