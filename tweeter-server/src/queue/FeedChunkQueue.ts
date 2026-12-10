// AI-assisted: see AI-ATTRIBUTION.md
import { FeedChunkReference } from "./FeedChunkReference";

export interface FeedChunkQueue {
  /** Throw if publication failed or its outcome is uncertain. */
  send(reference: FeedChunkReference, eligibleAt?: number): Promise<void>;
}
