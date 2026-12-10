// AI-assisted: see AI-ATTRIBUTION.md
import { Context, SQSBatchResponse } from "aws-lambda";
import { WorkFailure } from "./WorkRecords";
export function remainingBudget(context: Pick<Context, "getRemainingTimeInMillis">): () => void {
  return () => { if (context.getRemainingTimeInMillis() < 5000) throw new Error("Worker budget exhausted; retry retained work"); };
}
export function sqsFailures(failures: WorkFailure[]): SQSBatchResponse {
  if (failures.length) console.warn("Retryable queue records", failures.length);
  return { batchItemFailures: failures.map(failure => ({ itemIdentifier: failure.messageId })) };
}
