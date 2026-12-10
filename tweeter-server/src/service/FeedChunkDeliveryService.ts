// AI-assisted: see AI-ATTRIBUTION.md
import { StorageError } from "../dao/Errors";
import { FeedDAO } from "../dao/FeedDAO";
import { FeedChunkDAO } from "../dao/FeedChunkDAO";
import { validateFeedChunk } from "../dao/PostingChunks";
import { FeedChunkReference } from "../queue/FeedChunkReference";

export class FeedChunkDeliveryService {
  constructor(private readonly chunks: FeedChunkDAO, private readonly feeds: FeedDAO) {}

  async deliver(reference: FeedChunkReference, beforeBatch: () => void = () => {}): Promise<void> {
    const chunk = await this.chunks.get(reference);
    if (!chunk) throw new StorageError("Feed chunk is missing or inconsistent");
    try { validateFeedChunk(reference.authorAlias, chunk); }
    catch { throw new StorageError("Feed chunk is missing or inconsistent"); }
    let delivered = chunk.delivered;
    while (delivered < chunk.recipients.length) {
      beforeBatch();
      const next = Math.min(delivered + 25, chunk.recipients.length);
      await this.feeds.deliver(chunk.recipients.slice(delivered, next), chunk.status);
      const advanced = await this.chunks.advance(reference, delivered, next);
      if (!Number.isSafeInteger(advanced) || advanced < next || advanced > chunk.recipients.length) throw new StorageError("Feed chunk checkpoint is inconsistent");
      delivered = advanced;
    }
  }
}
