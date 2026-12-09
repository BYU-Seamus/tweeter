// AI-assisted: see AI-ATTRIBUTION.md
import { PostWorkReference } from "./PostWorkReference";

export class QueuePublicationError extends Error {}
export interface PostWorkQueue {
  /** Throw on failed or uncertain publication. Duplicate references are safe to retry. */
  send(reference: PostWorkReference): Promise<void>;
}
