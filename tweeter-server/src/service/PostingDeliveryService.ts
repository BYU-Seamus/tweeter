// AI-assisted: see AI-ATTRIBUTION.md
import { StoryDAO } from "../dao/StoryDAO";
import { FeedDAO } from "../dao/FeedDAO";
import { StorageError } from "../dao/Errors";
import { PostWorkReference } from "../queue/PostWorkReference";

/** Resumes durable delivery without authentication, audience queries, or transport knowledge. */
export class PostingDeliveryService {
  constructor(private readonly stories: StoryDAO, private readonly feeds: FeedDAO) {}

  /** Failures propagate: a missing journal or incomplete batch must never acknowledge work. */
  async deliver(reference: PostWorkReference, beforeBatch: () => void = () => {}): Promise<void> {
    const posting = await this.stories.getPost(reference.authorAlias, reference.requestId);
    if (!posting || posting.requestId !== reference.requestId || posting.status.author.alias !== reference.authorAlias ||
      !Number.isSafeInteger(posting.delivered) || posting.delivered < 0 || posting.delivered > posting.recipients.length) {
      throw new StorageError("Posting journal is missing or inconsistent");
    }
    let delivered = posting.delivered;
    while (delivered < posting.recipients.length) {
      beforeBatch();
      const next = Math.min(delivered + 25, posting.recipients.length);
      await this.feeds.deliver(posting.recipients.slice(delivered, next), posting.status);
      const checkpoint = await this.stories.advancePost(reference.authorAlias, reference.requestId, delivered, next);
      // A competing worker may already have advanced farther; regressions cannot skip work or loop forever.
      if (!Number.isSafeInteger(checkpoint) || checkpoint < next || checkpoint > posting.recipients.length) {
        throw new StorageError("Posting checkpoint is inconsistent");
      }
      delivered = checkpoint;
    }
  }
}
