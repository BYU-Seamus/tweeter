// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { InvalidStorageInputError } from "../Errors";
import { Page, TimelinePageRequest, StoredStatus } from "../Records";
import { STATUS_ID_PATTERN } from "../StatusIdentity";
import { storageCall } from "./DynamoErrors";
import { decodeCursor, encodeCursor, pageLimit } from "./Pagination";

export { statusKey } from "../StatusIdentity";
export async function timelinePage(client: DynamoDBDocumentClient, table: string,
  kind: "story" | "feed", ownerAlias: string, page: TimelinePageRequest): Promise<Page<StoredStatus>> {
  const limit = pageLimit(page);
  const scope = `${kind}:${ownerAlias}`;
  let key: Record<string, string> | undefined;
  if (page.afterId != null) {
    if (page.cursor != null || !STATUS_ID_PATTERN.test(page.afterId)) throw new InvalidStorageInputError("Invalid status cursor");
    key = { ownerAlias, statusKey: page.afterId };
  } else key = decodeCursor(page.cursor, scope, ["ownerAlias", "statusKey"], { ownerAlias });
  if (key && !STATUS_ID_PATTERN.test(key.statusKey)) throw new InvalidStorageInputError("Invalid status cursor");
  const result = await storageCall(() => client.send(new QueryCommand({
    TableName: table, KeyConditionExpression: "ownerAlias = :owner AND statusKey BETWEEN :first AND :last",
    ExpressionAttributeValues: { ":owner": ownerAlias, ":first": "0000000000000000#", ":last": "9999999999999999#~" },
    ScanIndexForward: false, ConsistentRead: true, Limit: limit, ExclusiveStartKey: key
  })));
  return { items: (result.Items ?? []).map(item => item.status as StoredStatus),
    cursor: encodeCursor(scope, result.LastEvaluatedKey) };
}
