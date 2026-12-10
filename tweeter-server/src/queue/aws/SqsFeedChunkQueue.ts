// AI-assisted: see AI-ATTRIBUTION.md
import { SQSClient } from "@aws-sdk/client-sqs";
import { FeedChunkQueue } from "../FeedChunkQueue";
import { FeedChunkReference } from "../FeedChunkReference";
import { SqsWorkPublisher } from "./SqsWorkPublisher";

export class SqsFeedChunkQueue implements FeedChunkQueue {
  private readonly publisher: SqsWorkPublisher;
  constructor(client: SQSClient, queueUrl: string) { this.publisher = new SqsWorkPublisher(client, queueUrl); }
  async send(reference: FeedChunkReference, eligibleAt = Date.now()): Promise<void> {
    const delaySeconds = Math.min(900, Math.max(0, Math.ceil((eligibleAt - Date.now()) / 1000)));
    return this.publisher.send(JSON.stringify(FeedChunkReference.from(reference)), delaySeconds);
  }
}
