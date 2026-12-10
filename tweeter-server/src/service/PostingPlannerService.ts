// AI-assisted: see AI-ATTRIBUTION.md
import { StorageError } from "../dao/Errors";
import { FeedChunkDAO } from "../dao/FeedChunkDAO";
import { PostingPlanDAO } from "../dao/PostingPlanDAO";
import { AUDIENCE_CHUNK_SIZE, MAX_PLANNED_RECIPIENTS } from "../dao/PostingChunks";
import { statusKey } from "../dao/StatusIdentity";
import { FeedChunkQueue } from "../queue/FeedChunkQueue";
import { FeedChunkReference } from "../queue/FeedChunkReference";
import { PostWorkReference } from "../queue/PostWorkReference";

/** Bridges retained inline-audience journals to bounded second-queue work, without recapture. */
export class PostingPlannerService {
  constructor(private readonly plans: PostingPlanDAO, private readonly chunks: FeedChunkDAO,
    private readonly queue: FeedChunkQueue) {}

  async plan(reference: PostWorkReference, beforeChunk: () => void = () => {}): Promise<void> {
    const plan = await this.plans.get(reference);
    const posting = plan?.posting;
    if (!plan || !posting || posting.requestId !== reference.requestId || posting.status?.author?.alias !== reference.authorAlias ||
      !Array.isArray(posting.recipients) || posting.recipients.length > MAX_PLANNED_RECIPIENTS ||
      new Set(posting.recipients).size !== posting.recipients.length ||
      posting.recipients.some(alias => typeof alias !== "string" || !alias.trim() || Buffer.byteLength(alias, "utf8") > 100) ||
      !Number.isSafeInteger(posting.delivered) || posting.delivered < 0 || posting.delivered > posting.recipients.length) {
      throw new StorageError("Posting journal cannot be planned");
    }
    statusKey(posting.status);
    const count = Math.ceil(posting.recipients.length / AUDIENCE_CHUNK_SIZE);
    let index = plan.nextChunk;
    if (!Number.isSafeInteger(index) || index < 0 || index > count) throw new StorageError("Planning checkpoint is inconsistent");
    while (index < count) {
      beforeChunk();
      const start = index * AUDIENCE_CHUNK_SIZE;
      const recipients = posting.recipients.slice(start, start + AUDIENCE_CHUNK_SIZE);
      const chunkReference = FeedChunkReference.from({ ...reference, chunkIndex: index });
      await this.chunks.prepare(chunkReference, { status: posting.status, recipients,
        delivered: Math.min(recipients.length, Math.max(0, posting.delivered - start)) });
      await this.queue.send(chunkReference);
      const advanced = await this.plans.advance(reference, index, index + 1);
      if (!Number.isSafeInteger(advanced) || advanced < index + 1 || advanced > count) throw new StorageError("Planning checkpoint is inconsistent");
      index = advanced;
    }
  }
}
