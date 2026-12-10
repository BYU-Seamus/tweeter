// AI-assisted: see AI-ATTRIBUTION.md
import { Context, SQSEvent } from "aws-lambda";
import { FeedChunkWorkHandler } from "./FeedChunkWorkHandler";
import { remainingBudget, sqsFailures } from "./QueueRuntime";
import { getWorkers } from "./Workers";
export const handler = async (event: SQSEvent, context: Context) => sqsFailures(await new FeedChunkWorkHandler({
  deliver: reference => getWorkers().feed.deliver(reference, remainingBudget(context))
}).handle(event.Records));
