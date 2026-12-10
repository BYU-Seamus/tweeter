// AI-assisted: see AI-ATTRIBUTION.md
import { UserDto } from "tweeter-shared";

/** Storage records stay server-side; never serialize credentials into a public user. */
export interface UserRecord {
  profile: UserDto;
  passwordHash: string;
  followerCount: number;
  followeeCount: number;
  audienceHistoryReady?: boolean;
  relationshipVersion?: number; // incremented with every inbound relationship change
}
export interface SessionRecord {
  tokenDigest: string;
  alias: string;
  lastActivity: number; // epoch milliseconds
  expiresAt: number; // epoch milliseconds; adapters translate TTL to seconds
}
export interface FollowRecord { followerAlias: string; followeeAlias: string; createdAt: number; historyStartVersion?: number; }
export interface StoredStatus { id: string; author: UserDto; post: string; timestamp: number; }
export interface Page<T> { items: T[]; cursor: string | null; }
export interface PageRequest { limit: number; cursor?: string | null; }
export interface TimelinePageRequest extends PageRequest { afterId?: string | null; }
/** Immutable audience/status plus monotonic delivery progress for a posting intent. */
export interface PostingRecord {
  requestId: string;
  status: StoredStatus;
  recipients: string[];
  delivered: number;
  /** Absent on legacy synchronous journals; queued creation also commits an outbox marker. */
  deliveryMode?: "queued";
}
export interface ProfileImage { bytes: Uint8Array; contentType: "image/png" | "image/jpeg" | "image/gif" | "image/webp"; }
