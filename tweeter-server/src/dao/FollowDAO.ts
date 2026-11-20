// AI-assisted: see AI-ATTRIBUTION.md
import { FollowRecord, Page, PageRequest } from "./Records";

/** afterAlias resumes after the other participant in this owner's ordered list.
 * It remains valid if that edge was removed. Supply it OR an opaque cursor. */
export interface FollowPageRequest extends PageRequest { afterAlias?: string | null; }
export interface FollowDAO {
  /** Relationship and both account counters change atomically. */
  follow(relationship: FollowRecord): Promise<void>;
  unfollow(followerAlias: string, followeeAlias: string): Promise<void>;
  get(followerAlias: string, followeeAlias: string): Promise<FollowRecord | null>;
  followers(alias: string, page: FollowPageRequest): Promise<Page<FollowRecord>>;
  followees(alias: string, page: FollowPageRequest): Promise<Page<FollowRecord>>;
}
