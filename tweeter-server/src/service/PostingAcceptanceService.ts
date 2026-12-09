// AI-assisted: see AI-ATTRIBUTION.md
import { ConflictError, StorageError } from "../dao/Errors";
import { PostingAcceptanceDAO } from "../dao/PostingAcceptanceDAO";
import { PostingRecord } from "../dao/Records";
import { PostWorkReference } from "../queue/PostWorkReference";

export interface PostingReceipt {
  readonly state: "accepted";
  readonly requestId: string;
  readonly statusId: string;
}

/** Internal boundary: the caller must authorize and prepare the server-derived audience snapshot. */
export class PostingAcceptanceService {
  constructor(private readonly stories: PostingAcceptanceDAO) {}

  async accept(snapshot: Omit<PostingRecord, "delivered" | "deliveryMode">,
    relationshipVersion: number, followerCount: number): Promise<PostingReceipt> {
    const posting: PostingRecord = { ...structuredClone(snapshot), delivered: 0, deliveryMode: "queued" };
    const reference = PostWorkReference.from({ authorAlias: posting.status.author.alias, requestId: posting.requestId });
    let saved = await this.stories.getPost(reference.authorAlias, reference.requestId);
    if (!saved) {
      try {
        await this.stories.acceptPost(posting, relationshipVersion, followerCount);
        saved = posting;
      } catch (error) {
        if (!(error instanceof ConflictError)) throw error;
        saved = await this.stories.getPost(reference.authorAlias, reference.requestId);
        if (!saved) throw error;
      }
    }
    if (saved.requestId !== reference.requestId || saved.status.author.alias !== reference.authorAlias) {
      throw new StorageError("Posting journal identity is inconsistent");
    }
    if (saved.status.post !== posting.status.post) throw new ConflictError("This posting request ID belongs to different content");
    // Legacy journals have no durable dispatch promise. Never silently upgrade an unfinished old post.
    if (saved.deliveryMode !== "queued") throw new ConflictError("Resume this posting request through synchronous delivery");
    return { state: "accepted", requestId: saved.requestId, statusId: saved.status.id };
  }
}
