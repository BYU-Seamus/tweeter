// AI-assisted: see AI-ATTRIBUTION.md
import { MAX_AUDIENCE_CHUNKS } from "../dao/PostingChunks";
import { PostWorkReference } from "./PostWorkReference";

export class InvalidFeedChunkReferenceError extends Error {
  constructor() { super("Feed work requires only an authorAlias, requestId and valid chunkIndex."); }
}

export class FeedChunkReference {
  private constructor(public readonly authorAlias: string, public readonly requestId: string,
    public readonly chunkIndex: number) { Object.freeze(this); }

  static from(value: unknown): FeedChunkReference {
    try {
      if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).length !== 3) throw new Error();
      const { authorAlias, requestId, chunkIndex } = value as Record<string, unknown>;
      const posting = PostWorkReference.from({ authorAlias, requestId });
      if (typeof chunkIndex !== "number" || !Number.isSafeInteger(chunkIndex) || chunkIndex < 0 || chunkIndex >= MAX_AUDIENCE_CHUNKS) throw new Error();
      return new FeedChunkReference(posting.authorAlias, posting.requestId, chunkIndex);
    } catch { throw new InvalidFeedChunkReferenceError(); }
  }
}
