// AI-assisted: see AI-ATTRIBUTION.md
import { Context, DynamoDBStreamEvent } from "aws-lambda";
import { dispatchOutboxStream } from "./OutboxStreamHandler";
import { remainingBudget } from "./QueueRuntime";
import { getWorkers } from "./Workers";
export const handler = (event: DynamoDBStreamEvent, context: Context) => dispatchOutboxStream(event, getWorkers().dispatch, remainingBudget(context));
