// AI-assisted: see AI-ATTRIBUTION.md
import { PostWorkReference } from "../queue/PostWorkReference";
import { handleWorkRecords, WorkFailure, WorkRecord } from "./WorkRecords";

export interface PostingWorkProcessor { deliver(reference: PostWorkReference): Promise<void>; }
export type PostingWorkRecord = WorkRecord;
export type PostingWorkFailure = WorkFailure;

/** Transport boundary. A future Lambda adapter must report these failures to its event source. */
export class PostingWorkHandler {
  constructor(private readonly delivery: PostingWorkProcessor) {}

  async handle(records: readonly PostingWorkRecord[]): Promise<PostingWorkFailure[]> {
    return handleWorkRecords(records, PostWorkReference.from, reference => this.delivery.deliver(reference));
  }
}
