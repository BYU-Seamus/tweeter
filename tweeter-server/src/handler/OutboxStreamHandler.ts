// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBStreamEvent, DynamoDBBatchResponse } from "aws-lambda";
import { PostWorkReference } from "../queue/PostWorkReference";
export interface OutboxPublisher { publish(reference: PostWorkReference): Promise<void>; }
/** NewImage decoding belongs at the stream transport boundary; business work receives only an identity. */
export async function dispatchOutboxStream(event: DynamoDBStreamEvent, publisher: OutboxPublisher,
  beforeRecord: () => void): Promise<DynamoDBBatchResponse> {
  const batchItemFailures: { itemIdentifier: string }[] = [];
  for (const record of event.Records) {
    if (record.eventName !== "INSERT" || record.dynamodb?.NewImage?.ownerAlias?.S !== "!posting-outbox") continue;
    const sequence = record.dynamodb?.SequenceNumber;
    if (!sequence) throw new Error("Missing stream sequence number");
    try {
      beforeRecord();
      const fields = record.dynamodb?.NewImage?.reference?.M;
      const reference = PostWorkReference.from({ authorAlias: fields?.authorAlias?.S, requestId: fields?.requestId?.S });
      if (!fields || Object.keys(fields).length !== 2) throw new Error("Invalid outbox reference");
      await publisher.publish(reference);
    } catch { batchItemFailures.push({ itemIdentifier: sequence }); }
  }
  if (batchItemFailures.length) console.warn("Retryable outbox stream records", batchItemFailures.length);
  return { batchItemFailures };
}
