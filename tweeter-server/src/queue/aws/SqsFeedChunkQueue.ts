// AI-assisted: see AI-ATTRIBUTION.md
import { SQSClient } from "@aws-sdk/client-sqs";
import { FeedChunkQueue } from "../FeedChunkQueue";
import { FeedChunkReference } from "../FeedChunkReference";
import { SqsWorkPublisher } from "./SqsWorkPublisher";

export class SqsFeedChunkQueue implements FeedChunkQueue {
  private readonly publisher: SqsWorkPublisher;
  constructor(client: SQSClient, queueUrl: string) { this.publisher = new SqsWorkPublisher(client, queueUrl); }
  async send(reference: FeedChunkReference): Promise<void> {
    return this.publisher.send(JSON.stringify(FeedChunkReference.from(reference)));
  }
}
