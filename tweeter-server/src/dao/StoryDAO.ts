// AI-assisted: see AI-ATTRIBUTION.md
import { Page, PageRequest, StoredStatus } from "./Records";
export interface StoryDAO {
  /** Same ID and content is an idempotent retry; conflicting content is rejected. */
  put(status: StoredStatus): Promise<void>;
  page(authorAlias: string, page: PageRequest): Promise<Page<StoredStatus>>;
}
