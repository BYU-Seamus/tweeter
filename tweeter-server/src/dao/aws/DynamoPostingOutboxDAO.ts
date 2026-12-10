// AI-assisted: see AI-ATTRIBUTION.md
import { DeleteCommand, DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { PostingOutboxDAO } from "../PostingOutboxDAO";
import { InvalidStorageInputError, StorageError } from "../Errors";
import { Page, PageRequest } from "../Records";
import { PostWorkReference } from "../../queue/PostWorkReference";
import { decodeCursor, encodeCursor, pageLimit } from "./Pagination";
import { storageCall } from "./DynamoErrors";

const ownerAlias = "!posting-outbox";
const prefix = "!dispatch#";
const scope = "posting-outbox:v1";
export function postingOutboxKey(reference: PostWorkReference) {
  return { ownerAlias, statusKey: `${prefix}${Buffer.from(reference.authorAlias, "utf8").toString("base64url")}.${reference.requestId}` };
}

/** Known-partition queries keep recovery independent of streams retention and application scans. */
export class DynamoPostingOutboxDAO implements PostingOutboxDAO {
  constructor(private readonly client: DynamoDBDocumentClient, private readonly table: string) {}

  async pending(page: PageRequest): Promise<Page<PostWorkReference>> {
    const limit = pageLimit(page);
    const key = decodeCursor(page.cursor, scope, ["ownerAlias", "statusKey"], { ownerAlias });
    if (key && !key.statusKey.startsWith(prefix)) throw new InvalidStorageInputError("Invalid outbox cursor");
    const result = await storageCall(() => this.client.send(new QueryCommand({
      TableName: this.table, KeyConditionExpression: "ownerAlias = :owner AND begins_with(statusKey, :prefix)",
      ExpressionAttributeValues: { ":owner": ownerAlias, ":prefix": prefix },
      ConsistentRead: true, Limit: limit, ExclusiveStartKey: key
    })));
    const items = (result.Items ?? []).map(item => {
      try {
        const reference = PostWorkReference.from(item.reference);
        const expected = postingOutboxKey(reference);
        if (item.ownerAlias !== expected.ownerAlias || item.statusKey !== expected.statusKey) throw new Error();
        return reference;
      } catch { throw new StorageError("Outbox record is inconsistent"); }
    });
    return { items, cursor: encodeCursor(scope, result.LastEvaluatedKey) };
  }

  async remove(reference: PostWorkReference): Promise<void> {
    await storageCall(() => this.client.send(new DeleteCommand({
      TableName: this.table, Key: postingOutboxKey(reference),
      ConditionExpression: "attribute_not_exists(statusKey) OR #reference = :reference",
      ExpressionAttributeNames: { "#reference": "reference" },
      ExpressionAttributeValues: { ":reference": { authorAlias: reference.authorAlias, requestId: reference.requestId } }
    })));
  }
}
