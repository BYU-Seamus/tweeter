// AI-assisted: see AI-ATTRIBUTION.md
import { SendMessageCommand, SQSClient } from "@aws-sdk/client-sqs";
import { anything, capture, instance, mock, reset, verify, when } from "@typestrong/ts-mockito";
import { QueuePublicationError } from "../src/queue/PostWorkQueue";
import { PostWorkReference } from "../src/queue/PostWorkReference";
import { SqsPostWorkQueue } from "../src/queue/aws/SqsPostWorkQueue";

const reference = PostWorkReference.from({ authorAlias: "@author", requestId: "posting-request-0001" });
describe("SQS posting work adapter", () => {
  const client = mock(SQSClient), queue = new SqsPostWorkQueue(instance(client), "https://configured-queue");
  beforeEach(() => reset(client));

  it("sends only the validated work identity and waits for an acknowledged send", async () => {
    when(client.send(anything())).thenResolve({ $metadata: {}, MessageId: "message-id" });
    await queue.send(reference);
    expect((capture(client.send).last()[0] as SendMessageCommand).input).toEqual({
      QueueUrl: "https://configured-queue", MessageBody: JSON.stringify({ ...reference })
    });
    verify(client.send(anything())).once();
  });

  it.each(["", undefined])("rejects a response with no valid message acknowledgement (%s)", async MessageId => {
    when(client.send(anything())).thenResolve({ $metadata: {}, MessageId });
    await expect(queue.send(reference)).rejects.toBeInstanceOf(QueuePublicationError);
  });

  it("masks SDK details and leaves uncertain sends retryable", async () => {
    when(client.send(anything())).thenReject(new Error("private AWS details"));
    await expect(queue.send(reference)).rejects.toThrow("Posting work publication failed or is uncertain");
  });

  it("rejects missing queue configuration without a client call", () => {
    expect(() => new SqsPostWorkQueue(instance(client), " ")).toThrow("Posting queue URL is required");
    verify(client.send(anything())).never();
  });
});
