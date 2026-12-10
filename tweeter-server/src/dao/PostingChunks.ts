// AI-assisted: see AI-ATTRIBUTION.md
import { InvalidStorageInputError } from "./Errors";
import { statusKey } from "./StatusIdentity";
import { PostingRecord, StoredStatus } from "./Records";

export const AUDIENCE_CHUNK_SIZE = 100;
export const MAX_PLANNED_RECIPIENTS = 10_000;
export const MAX_AUDIENCE_CHUNKS = MAX_PLANNED_RECIPIENTS / AUDIENCE_CHUNK_SIZE;

/** Planning progress means acknowledged publication of every preceding chunk reference. */
export interface PostingPlan { posting: PostingRecord; nextChunk: number; }
/** Status and recipients are immutable. Only this chunk's delivered prefix advances. */
export interface FeedChunk { status: StoredStatus; recipients: string[]; delivered: number; }

/** Shared validation for saved chunks and preparation; invalid storage must stay observable. */
export function validateFeedChunk(authorAlias: string, chunk: FeedChunk): void {
  if (!chunk || !chunk.status || chunk.status.author?.alias !== authorAlias || !Array.isArray(chunk.recipients) ||
    !chunk.recipients.length || chunk.recipients.length > AUDIENCE_CHUNK_SIZE ||
    new Set(chunk.recipients).size !== chunk.recipients.length ||
    chunk.recipients.some(alias => typeof alias !== "string" || !alias.trim() || Buffer.byteLength(alias, "utf8") > 100) ||
    !Number.isSafeInteger(chunk.delivered) || chunk.delivered < 0 || chunk.delivered > chunk.recipients.length ||
    Buffer.byteLength(JSON.stringify(chunk), "utf8") > 300_000) throw new InvalidStorageInputError("Invalid feed chunk");
  statusKey(chunk.status);
}
