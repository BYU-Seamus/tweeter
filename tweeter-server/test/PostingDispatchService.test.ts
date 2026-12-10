// AI-assisted: see AI-ATTRIBUTION.md
import { anything, deepEqual, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { PostingOutboxDAO } from "../src/dao/PostingOutboxDAO";
import { StorageError } from "../src/dao/Errors";
import { PostWorkQueue, QueuePublicationError } from "../src/queue/PostWorkQueue";
import { PostWorkReference } from "../src/queue/PostWorkReference";
import { PostingDispatchService } from "../src/service/PostingDispatchService";

const ref = (suffix: number) => PostWorkReference.from({ authorAlias: "@author", requestId: `posting-request-000${suffix}` });
const refs = [ref(1), ref(2), ref(3)];

describe("bounded recoverable outbox dispatch", () => {
  let outbox: PostingOutboxDAO, queue: PostWorkQueue, service: PostingDispatchService;
  beforeEach(() => {
    outbox = mock<PostingOutboxDAO>(); queue = mock<PostWorkQueue>();
    service = new PostingDispatchService(instance(outbox), instance(queue));
    when(outbox.pending(anything())).thenResolve({ items: refs, cursor: "next" });
  });

  it("awaits successful publication before retirement and returns bounded continuation", async () => {
    const sent = new Set<string>();
    when(queue.send(anything())).thenCall(async reference => { sent.add(reference.requestId); });
    when(outbox.remove(anything())).thenCall(async reference => { expect(sent.has(reference.requestId)).toBe(true); });
    expect(await service.dispatch({ limit: 3, cursor: "previous" })).toEqual({ dispatched: 3, cursor: "next", failures: [] });
    verify(outbox.pending(deepEqual({ limit: 3, cursor: "previous" }))).once();
  });

  it("retains failed work while processing all other records on the page", async () => {
    const error = new QueuePublicationError();
    when(queue.send(refs[1])).thenReject(error);
    expect(await service.dispatch({ limit: 3 })).toEqual({ dispatched: 2, cursor: "next", failures: [{ reference: refs[1], error }] });
    verify(outbox.remove(refs[1])).never(); verify(outbox.remove(refs[0])).once(); verify(outbox.remove(refs[2])).once();
  });

  it("retains removal errors for idempotent queue replay, then continues the page", async () => {
    const error = new StorageError();
    when(outbox.remove(refs[0])).thenReject(error);
    const result = await service.dispatch({ limit: 3 });
    expect(result.dispatched).toBe(2); expect(result.failures).toEqual([{ reference: refs[0], error }]);
    verify(queue.send(refs[2])).once();
  });

  it("propagates recovery-query failure without claiming success", async () => {
    when(outbox.pending(anything())).thenReject(new StorageError());
    await expect(service.dispatch({ limit: 3 })).rejects.toBeInstanceOf(StorageError);
    verify(queue.send(anything())).never();
  });

  it("rejects empty nonterminal pages", async () => {
    when(outbox.pending(anything())).thenResolve({ items: [], cursor: "stuck" });
    await expect(service.dispatch({ limit: 3 })).rejects.toBeInstanceOf(StorageError);
  });

  it("accepts an empty terminal sweep", async () => {
    when(outbox.pending(anything())).thenResolve({ items: [], cursor: null });
    expect(await service.dispatch({ limit: 3 })).toEqual({ dispatched: 0, cursor: null, failures: [] });
    verify(queue.send(anything())).never();
  });
});
