// AI-assisted: see AI-ATTRIBUTION.md
import { SendMessageCommand, SQSClient } from "@aws-sdk/client-sqs";
import { anything, capture, deepEqual, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { FeedChunkProcessor, FeedChunkWorkHandler } from "../src/handler/FeedChunkWorkHandler";
import { FeedChunkReference, InvalidFeedChunkReferenceError } from "../src/queue/FeedChunkReference";
import { SqsFeedChunkQueue } from "../src/queue/aws/SqsFeedChunkQueue";
import { QueuePublicationError } from "../src/queue/PostWorkQueue";

const fields = { authorAlias: "@author", requestId: "posting-request-0001", chunkIndex: 0 };
const invalid = [null, [], true, {}, { ...fields, authorAlias: " " }, { ...fields, requestId: "bad" },
  { ...fields, chunkIndex: -1 }, { ...fields, chunkIndex: 100 }, { ...fields, chunkIndex: 0.5 },
  { ...fields, chunkIndex: "0" }, { ...fields, token: "secret" }, { ...fields, status: "untrusted" },
  { ...fields, recipients: ["@forged"] }];

describe("second-queue reference and record handling", () => {
  it.each(invalid.map(value => [JSON.stringify(value)]))("retains invalid work %s without delegating", async body => {
    const processor = mock<FeedChunkProcessor>();
    const failures = await new FeedChunkWorkHandler(instance(processor)).handle([{ messageId: "bad", body }]);
    expect(failures).toEqual([{ messageId: "bad", error: expect.any(InvalidFeedChunkReferenceError) }]);
    verify(processor.deliver(anything())).never();
  });

  it.each([0, 99])("roundtrips immutable chunk %s with identity only", chunkIndex => {
    const reference = FeedChunkReference.from({ ...fields, chunkIndex });
    expect(Object.isFrozen(reference)).toBe(true);
    expect(JSON.parse(JSON.stringify(reference))).toEqual({ ...fields, chunkIndex });
  });

  it("processes records on both sides of malformed JSON and retryable worker failure", async () => {
    const processor = mock<FeedChunkProcessor>(), error = new Error("retry me");
    const failed = FeedChunkReference.from({ ...fields, chunkIndex: 1 });
    when(processor.deliver(deepEqual(failed))).thenReject(error);
    const result = await new FeedChunkWorkHandler(instance(processor)).handle([
      { messageId: "ok-before", body: JSON.stringify(fields) },
      { messageId: "bad-json", body: "{" },
      { messageId: "failed", body: JSON.stringify(failed) },
      { messageId: "ok-after", body: JSON.stringify(fields) }
    ]);
    expect(result).toEqual([{ messageId: "bad-json", error: expect.any(SyntaxError) }, { messageId: "failed", error }]);
    verify(processor.deliver(deepEqual(FeedChunkReference.from(fields)))).twice();
  });

  it("uses the second queue URL and sends only a validated chunk reference", async () => {
    const client = mock(SQSClient);
    when(client.send(anything())).thenResolve({ $metadata: {}, MessageId: "confirmed" });
    await new SqsFeedChunkQueue(instance(client), "https://feed-queue").send(FeedChunkReference.from(fields));
    expect((capture(client.send).last()[0] as SendMessageCommand).input).toEqual({ QueueUrl: "https://feed-queue", MessageBody: JSON.stringify(fields) });
  });

  it.each(["no-ack", "sdk-failure"])("keeps %s publication retryable", async kind => {
    const client = mock(SQSClient);
    if (kind === "no-ack") when(client.send(anything())).thenResolve({ $metadata: {} });
    else when(client.send(anything())).thenReject(new Error("private details"));
    await expect(new SqsFeedChunkQueue(instance(client), "https://feed-queue").send(FeedChunkReference.from(fields)))
      .rejects.toBeInstanceOf(QueuePublicationError);
  });

  it("rejects extra fields before sending to SQS", async () => {
    const client = mock(SQSClient);
    await expect(new SqsFeedChunkQueue(instance(client), "https://feed-queue").send({ ...fields, token: "secret" } as FeedChunkReference))
      .rejects.toBeInstanceOf(InvalidFeedChunkReferenceError);
    verify(client.send(anything())).never();
  });
});
