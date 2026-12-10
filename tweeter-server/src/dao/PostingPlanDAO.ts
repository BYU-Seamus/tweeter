// AI-assisted: see AI-ATTRIBUTION.md
import { PostWorkReference } from "../queue/PostWorkReference";
import { PostingPlan } from "./PostingChunks";

export interface PostingPlanDAO {
  get(reference: PostWorkReference): Promise<PostingPlan | null>;
  /** Advance one acknowledged chunk; a concurrent newer checkpoint may be returned. */
  advance(reference: PostWorkReference, expected: number, next: number): Promise<number>;
}
