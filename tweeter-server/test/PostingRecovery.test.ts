// AI-assisted: see AI-ATTRIBUTION.md
import { Dto, Status, User } from "tweeter-shared";
import { anything, instance, mock, when } from "@typestrong/ts-mockito";
import { PostingAcceptanceDAO } from "../src/dao/PostingAcceptanceDAO";
import { PostingOutboxDAO } from "../src/dao/PostingOutboxDAO";
import { PostingRecord } from "../src/dao/Records";
import { FeedDAO } from "../src/dao/FeedDAO";
import { StoryDAO } from "../src/dao/StoryDAO";
import { StorageError } from "../src/dao/Errors";
import { PostingWorkHandler } from "../src/handler/PostingWorkHandler";
import { PostWorkReference } from "../src/queue/PostWorkReference";
import { PostWorkQueue, QueuePublicationError } from "../src/queue/PostWorkQueue";
import { PostingAcceptanceService } from "../src/service/PostingAcceptanceService";
import { PostingDispatchService } from "../src/service/PostingDispatchService";
import { PostingDeliveryService } from "../src/service/PostingDeliveryService";

// Real services/handler with durable-state collaborators. This is offline recovery evidence,
// not proof of live DynamoDB atomicity, SQS retention or a deployed recovery schedule.
it.each(["send-fails", "send-ack-lost", "remove-fails"])("recovers %s without a browser retry or user session", async failure => {
  const acceptance = mock<PostingAcceptanceDAO>(), stories = mock<StoryDAO>(), outbox = mock<PostingOutboxDAO>();
  const queue = mock<PostWorkQueue>(), feeds = mock<FeedDAO>();
  const journals = new Map<string, PostingRecord>(), pending = new Map<string, PostWorkReference>();
  const messages: string[] = [], feedRows = new Map<string, unknown>();
  const user = new User("Saved", "Author", "@writer", "photo");
  const status = new Status("Recover after commit", user, 1000, "0000000000001000#recover");
  const requestId = "posting-recovery-0001";
  when(acceptance.getPost(anything(), anything())).thenCall(async (_a, id) => journals.get(id) ?? null);
  when(acceptance.acceptPost(anything(), anything(), anything())).thenCall(async posting => {
    // Model the adapter's single transaction, not a separate journal/outbox write in the service.
    journals.set(posting.requestId, structuredClone(posting));
    pending.set(posting.requestId, PostWorkReference.from({ authorAlias: posting.status.author.alias, requestId: posting.requestId }));
  });
  when(outbox.pending(anything())).thenCall(async () => ({ items: [...pending.values()], cursor: null }));
  let first = true;
  when(queue.send(anything())).thenCall(async reference => {
    if (first && failure !== "remove-fails") {
      first = false;
      if (failure === "send-ack-lost") messages.push(JSON.stringify(reference));
      throw new QueuePublicationError();
    }
    messages.push(JSON.stringify(reference));
  });
  when(outbox.remove(anything())).thenCall(async reference => {
    if (first && failure === "remove-fails") { first = false; throw new StorageError(); }
    pending.delete(reference.requestId);
  });
  const receipt = await new PostingAcceptanceService(instance(acceptance)).accept({ requestId,
    status: { id: status.id!, timestamp: status.timestamp, post: status.post, author: Dto.user(user) },
    recipients: ["@old-reader", "@reader"] }, 7, 2);
  expect(receipt.state).toBe("accepted"); expect(journals.size).toBe(1); expect(pending.size).toBe(1);
  expect(messages).toEqual([]); // Simulates a crash after acceptance, before publication.

  const failedSweep = await new PostingDispatchService(instance(outbox), instance(queue)).dispatch({ limit: 10 });
  expect(failedSweep.failures).toHaveLength(1); expect(pending.size).toBe(1);
  // New dispatcher instance reads retained work; no token, request retry or previous service state is available.
  const recovered = await new PostingDispatchService(instance(outbox), instance(queue)).dispatch({ limit: 10 });
  expect(recovered).toEqual({ dispatched: 1, failures: [], cursor: null }); expect(pending.size).toBe(0);

  when(stories.getPost(anything(), anything())).thenCall(async (_a, id) => structuredClone(journals.get(id)));
  when(stories.advancePost(anything(), anything(), anything(), anything())).thenCall(async (_a, id, expected, next) => {
    expect(journals.get(id)!.delivered).toBe(expected); journals.get(id)!.delivered = next; return next;
  });
  when(feeds.deliver(anything(), anything())).thenCall(async (recipients, saved) => {
    for (const alias of recipients) feedRows.set(`${alias}:${saved.id}`, saved);
  });
  const worker = new PostingWorkHandler(new PostingDeliveryService(instance(stories), instance(feeds)));
  expect(await worker.handle(messages.map((body, i) => ({ messageId: String(i), body })))).toEqual([]);
  expect(feedRows.size).toBe(2); expect(journals.get(requestId)!.delivered).toBe(2);
  expect([...feedRows.keys()]).toEqual([`@old-reader:${status.id}`, `@reader:${status.id}`]);
  expect([...feedRows.values()].every(saved => JSON.stringify(saved) === JSON.stringify(journals.get(requestId)!.status))).toBe(true);
  expect(messages).toHaveLength(failure === "send-fails" ? 1 : 2);
});
