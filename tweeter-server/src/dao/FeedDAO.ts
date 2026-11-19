// AI-assisted: see AI-ATTRIBUTION.md
import { Page, PageRequest, StoredStatus } from "./Records";
export interface FeedDAO {
  /** Stable status IDs make repeated deliveries idempotent. Throws on exhausted retries. */
  deliver(recipientAliases: readonly string[], status: StoredStatus): Promise<void>;
  page(recipientAlias: string, page: PageRequest): Promise<Page<StoredStatus>>;
}
