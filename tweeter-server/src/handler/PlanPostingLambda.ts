// AI-assisted: see AI-ATTRIBUTION.md
import { Context, SQSEvent } from "aws-lambda";
import { PostingWorkHandler } from "./PostingWorkHandler";
import { remainingBudget, sqsFailures } from "./QueueRuntime";
import { getWorkers } from "./Workers";
export const handler = async (event: SQSEvent, context: Context) => sqsFailures(await new PostingWorkHandler({
  deliver: reference => getWorkers().planner.plan(reference, remainingBudget(context))
}).handle(event.Records));
