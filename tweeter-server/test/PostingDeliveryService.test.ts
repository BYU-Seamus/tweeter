// AI-assisted: see AI-ATTRIBUTION.md
import { Dto, Status, User } from "tweeter-shared";
import { anything, capture, deepEqual, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { StoryDAO } from "../src/dao/StoryDAO";
import { FeedDAO } from "../src/dao/FeedDAO";
import { ConflictError, StorageError } from "../src/dao/Errors";
import { PostingRecord } from "../src/dao/Records";
import { PostWorkReference } from "../src/queue/PostWorkReference";
import { PostingDeliveryService } from "../src/service/PostingDeliveryService";

const reference = PostWorkReference.from({ authorAlias: "@author", requestId: "posting-request-0001" });
const status = Dto.status(new Status("Saved post\nhttps://byu.edu", new User("Saved", "Author", "@author", "saved-photo"), 1000, "0000000000001000#saved"));

describe("journal-driven posting delivery", () => {
  let stories: StoryDAO, feeds: FeedDAO, service: PostingDeliveryService, job: PostingRecord;
  beforeEach(() => {
    stories = mock<StoryDAO>(); feeds = mock<FeedDAO>();
    job = { requestId: reference.requestId, status: { id: status.id!, author: structuredClone(status.user), post: status.post, timestamp: status.timestamp },
      recipients: Array.from({ length: 52 }, (_, i) => `@reader-${i}`), delivered: 0 };
    when(stories.getPost(reference.authorAlias, reference.requestId)).thenCall(async () => structuredClone(job));
    when(stories.advancePost(anything(), anything(), anything(), anything())).thenCall(async (_author, _id, expected, next) => {
      expect(job.delivered).toBe(expected); job.delivered = next; return next;
    });
    service = new PostingDeliveryService(instance(stories), instance(feeds));
  });

  it("loads saved identity/audience and checkpoints every completed batch of at most 25", async () => {
    await service.deliver(reference);
    const batches = [0, 1, 2].map(i => capture(feeds.deliver).byCallIndex(i));
    expect(batches.map(batch => batch[0].length)).toEqual([25, 25, 2]);
    expect(batches.flatMap(batch => batch[0])).toEqual(job.recipients);
    expect(batches.map(batch => batch[1])).toEqual([job.status, job.status, job.status]);
    verify(stories.getPost("@author", reference.requestId)).once();
    expect(job.delivered).toBe(52);
    verify(stories.beginPost(anything(), anything(), anything())).never();
  });

  it.each([0, 52])("does no writes for an empty/completed audience (%s)", async count => {
    job.recipients = job.recipients.slice(0, count); job.delivered = count;
    await service.deliver(reference);
    verify(feeds.deliver(anything(), anything())).never();
    verify(stories.advancePost(anything(), anything(), anything(), anything())).never();
  });

  it("retains completed progress after partial delivery and resumes only the remaining saved audience", async () => {
    when(feeds.deliver(anything(), anything())).thenResolve().thenReject(new StorageError());
    await expect(service.deliver(reference)).rejects.toBeInstanceOf(StorageError);
    expect(job.delivered).toBe(25);
    when(feeds.deliver(anything(), anything())).thenResolve();
    await service.deliver(reference);
    expect(capture(feeds.deliver).byCallIndex(2)).toEqual([job.recipients.slice(25, 50), job.status]);
    expect(job.delivered).toBe(52);
  });

  it("replays an ambiguous partial batch with stable keys, then ignores completed duplicate work", async () => {
    const rows = new Map<string, unknown>(); let attempt = 0;
    when(feeds.deliver(anything(), anything())).thenCall(async (recipients: string[], saved) => {
      for (const alias of recipients) {
        rows.set(`${alias}:${saved.id}`, saved);
        if (attempt++ === 4) throw new StorageError();
      }
    });
    await expect(service.deliver(reference)).rejects.toBeInstanceOf(StorageError);
    expect(job.delivered).toBe(0); expect(rows.size).toBe(5);
    await service.deliver(reference);
    expect(rows.size).toBe(52); expect(job.delivered).toBe(52);
    await service.deliver(reference);
    verify(feeds.deliver(anything(), anything())).times(4);
    expect([...rows.values()].every(saved => JSON.stringify(saved) === JSON.stringify(job.status))).toBe(true);
  });

  it.each([false, true])("recovers a lost checkpoint acknowledgement (committed=%s)", async committed => {
    when(stories.advancePost(anything(), anything(), anything(), anything())).thenCall(async (_a, _r, _e, next) => {
      if (committed) job.delivered = next;
      throw new StorageError();
    });
    await expect(service.deliver(reference)).rejects.toBeInstanceOf(StorageError);
    expect(job.delivered).toBe(committed ? 25 : 0);
    when(stories.advancePost(anything(), anything(), anything(), anything())).thenCall(async (_a, _r, _e, next) => { job.delivered = next; return next; });
    await service.deliver(reference);
    expect(capture(feeds.deliver).byCallIndex(1)).toEqual([job.recipients.slice(committed ? 25 : 0, committed ? 50 : 25), job.status]);
    expect(job.delivered).toBe(52);
  });

  it("accepts a concurrent newer checkpoint without redelivering already completed batches", async () => {
    when(stories.advancePost("@author", reference.requestId, 0, 25)).thenCall(async () => { job.delivered = 50; return 50; });
    await service.deliver(reference);
    expect(capture(feeds.deliver).last()[0]).toEqual(job.recipients.slice(50));
    verify(feeds.deliver(anything(), anything())).twice();
    expect(job.delivered).toBe(52);
  });

  it("leaves a checkpoint conflict observable for retry", async () => {
    when(stories.advancePost(anything(), anything(), anything(), anything())).thenReject(new ConflictError());
    await expect(service.deliver(reference)).rejects.toBeInstanceOf(ConflictError);
    expect(job.delivered).toBe(0);
    verify(feeds.deliver(anything(), anything())).once();
  });

  it.each([-1, 0, 24, 53, 25.5, NaN])("rejects an impossible returned checkpoint %s", async checkpoint => {
    when(stories.advancePost(anything(), anything(), anything(), anything())).thenResolve(checkpoint);
    await expect(service.deliver(reference)).rejects.toBeInstanceOf(StorageError);
    verify(feeds.deliver(anything(), anything())).once();
  });

  it.each([-1, 53, 1.5, NaN])("rejects invalid saved progress %s before delivery", async delivered => {
    job.delivered = delivered;
    await expect(service.deliver(reference)).rejects.toBeInstanceOf(StorageError);
    verify(feeds.deliver(anything(), anything())).never();
  });

  it.each(["missing", "author", "request"])("rejects a %s journal rather than acknowledging lost work", async kind => {
    if (kind === "missing") when(stories.getPost(anything(), anything())).thenResolve(null);
    else if (kind === "author") job.status.author.alias = "@other";
    else job.requestId = "another-request-0001";
    await expect(service.deliver(reference)).rejects.toBeInstanceOf(StorageError);
    verify(feeds.deliver(anything(), anything())).never();
  });

  it("propagates read failures and the caller's budget failure without writing", async () => {
    const error = new Error("budget expired");
    await expect(service.deliver(reference, () => { throw error; })).rejects.toBe(error);
    when(stories.getPost(anything(), anything())).thenReject(new StorageError());
    await expect(service.deliver(reference)).rejects.toBeInstanceOf(StorageError);
    verify(feeds.deliver(anything(), anything())).never();
  });

  it("checks the budget before each batch and retains earlier progress", async () => {
    let checks = 0;
    await expect(service.deliver(reference, () => { if (++checks === 2) throw new Error("expired"); })).rejects.toThrow("expired");
    expect(job.delivered).toBe(25);
    verify(feeds.deliver(deepEqual(job.recipients.slice(0, 25)), deepEqual(job.status))).once();
  });
});
