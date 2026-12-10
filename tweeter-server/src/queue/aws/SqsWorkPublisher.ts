// AI-assisted: see AI-ATTRIBUTION.md
import { SendMessageCommand, SQSClient } from "@aws-sdk/client-sqs";
import { QueuePublicationError } from "../PostWorkQueue";

/** Shared confirmed-publication/error policy; protocol adapters validate their own payloads. */
export class SqsWorkPublisher {
  constructor(private readonly client: SQSClient, private readonly queueUrl: string) {
    if (!queueUrl.trim()) throw new Error("Posting queue URL is required");
  }
  async send(body: string, delaySeconds = 0): Promise<void> {
    try {
      const result = await this.client.send(new SendMessageCommand({ QueueUrl: this.queueUrl, MessageBody: body, ...(delaySeconds > 0 ? { DelaySeconds: delaySeconds } : {}) }));
      if (!result.MessageId) throw new Error("Missing publication acknowledgement");
    } catch { throw new QueuePublicationError("Posting work publication failed or is uncertain"); }
  }
}
