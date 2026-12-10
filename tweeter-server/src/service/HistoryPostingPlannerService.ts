// AI-assisted: see AI-ATTRIBUTION.md
import { AsyncPostingDAO, AudienceHistoryDAO } from "../dao/AsyncPostingDAO";
import { FeedChunkDAO } from "../dao/FeedChunkDAO";
import { StorageError } from "../dao/Errors";
import { FeedChunkQueue } from "../queue/FeedChunkQueue";
import { FeedChunkReference } from "../queue/FeedChunkReference";
import { PostWorkReference } from "../queue/PostWorkReference";
import { PostingPlannerService } from "./PostingPlannerService";

export class HistoryPostingPlannerService {
  constructor(private readonly posts: AsyncPostingDAO, private readonly history: AudienceHistoryDAO,
    private readonly chunks: FeedChunkDAO, private readonly queue: FeedChunkQueue, private readonly legacy: PostingPlannerService) {}
  async plan(reference: PostWorkReference, beforeChunk: () => void = () => {}): Promise<void> {
    const posting = await this.posts.get(reference);
    if (!posting) throw new StorageError("Accepted posting is missing");
    if (posting.deliveryMode !== "history") return this.legacy.plan(reference, beforeChunk);
    if (posting.requestId !== reference.requestId || posting.status.author.alias !== reference.authorAlias ||
      !Number.isSafeInteger(posting.recipientCount) || posting.recipientCount < 0 || posting.recipientCount > 10000) throw new StorageError("Accepted audience is inconsistent");
    let progress = await this.posts.plan(reference);
    while (!progress.complete) {
      beforeChunk();
      if (progress.plannedRecipients === posting.recipientCount) {
        await this.posts.advancePlan(reference, progress, { ...progress, cursor: null, complete: true });
        return;
      }
      const page = await this.history.page(reference.authorAlias, posting.audienceVersion, progress.cursor, beforeChunk);
      const count = progress.plannedRecipients + page.items.length;
      if (page.items.length > 100 || count > posting.recipientCount ||
        (page.cursor === null && count !== posting.recipientCount) || (page.cursor !== null && page.cursor === progress.cursor)) throw new StorageError("Audience history is incomplete or inconsistent");
      if (page.items.length) {
        const chunk = FeedChunkReference.from({ ...reference, chunkIndex: progress.nextChunk });
        await this.chunks.prepare(chunk, { status: posting.status, recipients: page.items, delivered: 0 });
        // Spread one post's eligible writes across the measured 100-WCU feed budget.
        const eligibleAt = posting.status.timestamp + progress.plannedRecipients * 10;
        await this.queue.send(chunk, eligibleAt);
      }
      const complete = page.cursor === null || count === posting.recipientCount;
      const next = { ...progress, cursor: complete ? null : page.cursor, nextChunk: progress.nextChunk + (page.items.length ? 1 : 0),
        plannedRecipients: count, complete };
      await this.posts.advancePlan(reference, progress, next);
      progress = next;
    }
  }
}
