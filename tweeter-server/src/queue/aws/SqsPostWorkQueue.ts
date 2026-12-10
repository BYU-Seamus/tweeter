// AI-assisted: see AI-ATTRIBUTION.md
import { SQSClient } from "@aws-sdk/client-sqs";
import { PostWorkQueue } from "../PostWorkQueue";
import { PostWorkReference } from "../PostWorkReference";
import { SqsWorkPublisher } from "./SqsWorkPublisher";

/** The composition root supplies a reused client and configured Standard queue URL. */
export class SqsPostWorkQueue implements PostWorkQueue {
  private readonly publisher: SqsWorkPublisher;
  constructor(client: SQSClient, queueUrl: string) {
    this.publisher = new SqsWorkPublisher(client, queueUrl);
  }

  async send(reference: PostWorkReference): Promise<void> {
    return this.publisher.send(JSON.stringify(PostWorkReference.from(reference)));
  }
}
