// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import { StoryDAO } from "../StoryDAO";
import { Page, PageRequest, StoredStatus } from "../Records";
import { storageCall } from "./DynamoErrors";
import { statusKey, timelinePage } from "./DynamoTimeline";

export class DynamoStoryDAO implements StoryDAO {
  constructor(private readonly client: DynamoDBDocumentClient, private readonly table: string) {}
  async put(status: StoredStatus): Promise<void> {
    const key = statusKey(status);
    await storageCall(() => this.client.send(new PutCommand({
      TableName: this.table, Item: { ownerAlias: status.author.alias, statusKey: key, status },
      ConditionExpression: "attribute_not_exists(statusKey) OR #status = :status",
      ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":status": status }
    })));
  }
  page(authorAlias: string, page: PageRequest): Promise<Page<StoredStatus>> {
    return timelinePage(this.client, this.table, "story", authorAlias, page);
  }
}
