// AI-assisted: see AI-ATTRIBUTION.md
import { PostingRecord } from "./Records";
import { StoryDAO } from "./StoryDAO";

export interface PostingAcceptanceDAO extends Pick<StoryDAO, "getPost"> {
  /** Atomically create story, frozen queued journal, and durable pending dispatch marker. */
  acceptPost(posting: PostingRecord, relationshipVersion: number, followerCount: number): Promise<void>;
}
