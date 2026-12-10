// AI-assisted: see AI-ATTRIBUTION.md
import { FeedChunkReference } from "../queue/FeedChunkReference";
import { FeedChunk } from "./PostingChunks";

export interface FeedChunkDAO {
  /** Persist immutable content before publication; identical retries never reset progress. */
  prepare(reference: FeedChunkReference, chunk: FeedChunk): Promise<void>;
  get(reference: FeedChunkReference): Promise<FeedChunk | null>;
  /** Advance at most 25 completed recipients, accepting compatible newer progress. */
  advance(reference: FeedChunkReference, expected: number, next: number): Promise<number>;
}
