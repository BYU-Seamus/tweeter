// AI-assisted: see AI-ATTRIBUTION.md
import { Context } from "aws-lambda";
import { getWorkers } from "./Workers";
import { remainingBudget } from "./QueueRuntime";
export const handler = async (_event: unknown, context: Context): Promise<void> => {
  let cursor: string | null = null, failures = 0;
  const budget = remainingBudget(context);
  do {
    if (context.getRemainingTimeInMillis() < 5000) break;
    const result = await getWorkers().dispatch.dispatch({ limit: 10, cursor }, budget);
    failures += result.failures.length;
    cursor = result.cursor;
  } while (cursor !== null);
  if (failures) throw new Error(`Outbox recovery retained ${failures} failed publication(s)`);
};
