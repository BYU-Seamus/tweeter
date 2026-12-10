// AI-assisted: see AI-ATTRIBUTION.md
import { StorageError } from "../dao/Errors";
import { PostingOutboxDAO } from "../dao/PostingOutboxDAO";
import { PageRequest } from "../dao/Records";
import { PostWorkQueue } from "../queue/PostWorkQueue";
import { PostWorkReference } from "../queue/PostWorkReference";

export interface PostingDispatchResult {
  readonly dispatched: number;
  readonly cursor: string | null;
  readonly failures: { reference: PostWorkReference; error: unknown }[];
}

/** A background invocation processes a bounded page; subsequent sweeps restart at the beginning. */
export class PostingDispatchService {
  constructor(private readonly outbox: PostingOutboxDAO, private readonly queue: PostWorkQueue) {}

  async publish(reference: PostWorkReference): Promise<void> {
    await this.queue.send(reference);
    await this.outbox.remove(reference);
  }

  async dispatch(page: PageRequest, beforePublish: () => void = () => {}): Promise<PostingDispatchResult> {
    const pending = await this.outbox.pending(page);
    if (!pending.items.length && pending.cursor !== null) throw new StorageError("Empty nonterminal outbox page");
    const failures: PostingDispatchResult["failures"] = [];
    let dispatched = 0;
    for (const reference of pending.items) {
      try {
        beforePublish();
        await this.publish(reference);
        dispatched++;
      } catch (error) { failures.push({ reference, error }); }
    }
    return { dispatched, cursor: pending.cursor, failures };
  }
}
