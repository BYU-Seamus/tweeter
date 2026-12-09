// AI-assisted: see AI-ATTRIBUTION.md
import { SendMessageCommand, SQSClient } from "@aws-sdk/client-sqs";
import { PostWorkQueue, QueuePublicationError } from "../PostWorkQueue";
import { PostWorkReference } from "../PostWorkReference";

/** The composition root supplies a reused client and configured Standard queue URL. */
export class SqsPostWorkQueue implements PostWorkQueue {
  constructor(private readonly client: SQSClient, private readonly queueUrl: string) {
    if (!queueUrl.trim()) throw new Error("Posting queue URL is required");
  }

  async send(reference: PostWorkReference): Promise<void> {
    const body = JSON.stringify(PostWorkReference.from(reference));
    try {
      const result = await this.client.send(new SendMessageCommand({ QueueUrl: this.queueUrl, MessageBody: body }));
      if (!result.MessageId) throw new Error("Missing publication acknowledgement");
    } catch { throw new QueuePublicationError("Posting work publication failed or is uncertain"); }
  }
}
