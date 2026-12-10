// AI-assisted: see AI-ATTRIBUTION.md
import { BatchWriteCommand, BatchWriteCommandInput, DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { FeedDAO } from "../FeedDAO";
import { InvalidStorageInputError, StorageError } from "../Errors";
import { Page, TimelinePageRequest, StoredStatus } from "../Records";
import { storageCall } from "./DynamoErrors";
import { statusKey, timelinePage } from "./DynamoTimeline";

type WriteRequests = NonNullable<BatchWriteCommandInput["RequestItems"]>[string];
export class DynamoFeedDAO implements FeedDAO {
  constructor(private readonly client: DynamoDBDocumentClient, private readonly table: string,
    private readonly pause: (milliseconds: number) => Promise<void> = ms => new Promise(resolve => setTimeout(resolve, ms)),
    private readonly random: () => number = Math.random) {}
  async deliver(recipientAliases: readonly string[], status: StoredStatus): Promise<void> {
    const key = statusKey(status);
    const aliases = [...new Set(recipientAliases)];
    if (aliases.some(alias => !alias)) throw new InvalidStorageInputError("Feed recipients must have aliases");
    for (let offset = 0; offset < aliases.length; offset += 25) {
      let pending: WriteRequests = aliases.slice(offset, offset + 25).map(ownerAlias => ({
        PutRequest: { Item: { ownerAlias, statusKey: key, status } }
      }));
      for (let attempt = 0; pending.length; attempt++) {
        if (attempt >= 10) throw new StorageError("Feed delivery retries exhausted");
        if (attempt) await this.pause(Math.floor((0.5 + this.random() / 2) * Math.min(1000, 100 * 2 ** (attempt - 1))));
        const result = await storageCall(async () => {
          try { return await this.client.send(new BatchWriteCommand({ RequestItems: { [this.table]: pending } })); }
          catch (error) {
            // A fully throttled batch throws instead of returning UnprocessedItems.
            // Keep the same pending keys inside this bounded retry budget in either case.
            if (error instanceof Error && ["ProvisionedThroughputExceededException", "ThrottlingException", "RequestLimitExceeded"].includes(error.name)) {
              return { UnprocessedItems: { [this.table]: pending } };
            }
            throw error;
          }
        });
        pending = result.UnprocessedItems?.[this.table] ?? [];
      }
    }
  }
  page(recipientAlias: string, page: TimelinePageRequest): Promise<Page<StoredStatus>> {
    return timelinePage(this.client, this.table, "feed", recipientAlias, page);
  }
}
