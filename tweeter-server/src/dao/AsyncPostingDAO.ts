// AI-assisted: see AI-ATTRIBUTION.md
import { PostingRecord, StoredStatus, Page } from "./Records";
import { PostWorkReference } from "../queue/PostWorkReference";

export interface HistoryPlan {
  version: 2; cursor: string | null; nextChunk: number; plannedRecipients: number; complete: boolean;
}
export interface HistoryPosting {
  deliveryMode: "history";
  requestId: string;
  status: StoredStatus;
  audienceVersion: number;
  recipientCount: number;
}
export type SavedPosting = HistoryPosting | PostingRecord;
export interface AsyncPostingDAO {
  get(reference: PostWorkReference): Promise<SavedPosting | null>;
  /** Atomically select a ready history version and save story, journal and dispatch intent. */
  accept(posting: HistoryPosting): Promise<void>;
  plan(reference: PostWorkReference): Promise<HistoryPlan>;
  advancePlan(reference: PostWorkReference, expected: HistoryPlan, next: HistoryPlan): Promise<void>;
}
export interface AudienceHistoryDAO {
  /** Deterministic selected-member order at this version; cursors end at the last selected member. */
  page(authorAlias: string, version: number, cursor: string | null, beforeQuery?: () => void): Promise<Page<string>>;
}
export const initialHistoryPlan = (): HistoryPlan => ({ version: 2, cursor: null, nextChunk: 0, plannedRecipients: 0, complete: false });
