// AI-assisted: see AI-ATTRIBUTION.md
import { FeedChunkReference } from "../queue/FeedChunkReference";
import { handleWorkRecords, WorkFailure, WorkRecord } from "./WorkRecords";

export interface FeedChunkProcessor { deliver(reference: FeedChunkReference): Promise<void>; }
export class FeedChunkWorkHandler {
  constructor(private readonly delivery: FeedChunkProcessor) {}
  async handle(records: readonly WorkRecord[]): Promise<WorkFailure[]> {
    return handleWorkRecords(records, FeedChunkReference.from, reference => this.delivery.deliver(reference));
  }
}
