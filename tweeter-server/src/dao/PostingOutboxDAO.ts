// AI-assisted: see AI-ATTRIBUTION.md
import { PostWorkReference } from "../queue/PostWorkReference";
import { Page, PageRequest } from "./Records";

export interface PostingOutboxDAO {
  pending(page: PageRequest): Promise<Page<PostWorkReference>>;
  /** Idempotently retire only this marker after confirmed queue publication. */
  remove(reference: PostWorkReference): Promise<void>;
}
