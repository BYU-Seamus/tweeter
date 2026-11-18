// AI-assisted: see AI-ATTRIBUTION.md
import { FollowRecord, Page, PageRequest } from "./Records";
export interface FollowDAO {
  /** Relationship and both account counters change atomically. */
  follow(relationship: FollowRecord): Promise<void>;
  unfollow(followerAlias: string, followeeAlias: string): Promise<void>;
  get(followerAlias: string, followeeAlias: string): Promise<FollowRecord | null>;
  followers(alias: string, page: PageRequest): Promise<Page<FollowRecord>>;
  followees(alias: string, page: PageRequest): Promise<Page<FollowRecord>>;
}
