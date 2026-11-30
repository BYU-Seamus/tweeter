// AI-assisted: see AI-ATTRIBUTION.md
import { Page, PostingRecord, StoredStatus, TimelinePageRequest } from "./Records";
export interface StoryDAO {
  /** Same ID and content is an idempotent retry; conflicting content is rejected. */
  put(status: StoredStatus): Promise<void>;
  getPost(authorAlias: string, requestId: string): Promise<PostingRecord | null>;
  /** Atomically freeze the audience and create the story iff its relationship version/count still match. */
  beginPost(posting: PostingRecord, relationshipVersion: number, followerCount: number): Promise<void>;
  /** Advance only the expected offset; a concurrent newer offset may be returned. */
  advancePost(authorAlias: string, requestId: string, expected: number, next: number): Promise<number>;
  page(authorAlias: string, page: TimelinePageRequest): Promise<Page<StoredStatus>>;
}
