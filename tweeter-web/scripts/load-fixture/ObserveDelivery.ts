// AI-assisted: see AI-ATTRIBUTION.md
import { UserDto } from "tweeter-shared";

export interface ExpectedStatus { id: string; post: string; timestamp: number; author: UserDto; }
export interface DeliveryRow { ownerAlias: string; statusKey: string; status: ExpectedStatus; }
export interface DeliveryObservation {
  complete: boolean;
  expected: number;
  observed: number;
  elapsedMs: number;
  maxJsonBytes: number;
  samples: { elapsedMs: number; observed: number }[];
}

/** Observe every known recipient key; no table counts, sampling or planning checkpoints stand in for feed rows. */
export async function observeDelivery(aliases: readonly string[], expected: ExpectedStatus,
  read: (batch: readonly string[], remainingMs: number) => Promise<DeliveryRow[]>,
  started: number, options: { timeoutMs?: number; pauseMs?: number; now?: () => number } = {}): Promise<DeliveryObservation> {
  const { timeoutMs = 180_000, pauseMs = 500, now = () => performance.now() } = options;
  if (!aliases.length || new Set(aliases).size !== aliases.length || timeoutMs <= 0 || pauseMs < 0) throw new Error("Invalid observation configuration");
  const pending = new Set(aliases), samples: DeliveryObservation["samples"] = [];
  let maxJsonBytes = 0;
  while (pending.size && now() - started < timeoutMs) {
    const remaining = [...pending];
    // Four concurrent BatchGet requests, at most 100 exact keys each.
    for (let offset = 0; offset < remaining.length && now() - started < timeoutMs; offset += 400) {
      const batches = Array.from({ length: Math.ceil(Math.min(400, remaining.length - offset) / 100) }, (_, index) => remaining.slice(offset + index * 100, offset + (index + 1) * 100));
      const results = await Promise.allSettled(batches.map(batch => read(batch, Math.max(1, timeoutMs - (now() - started)))));
      for (let index = 0; index < results.length; index++) {
        const result = results[index];
        if (result.status === "rejected") {
          if (now() - started >= timeoutMs && ["AbortError", "TimeoutError"].includes((result.reason as Error)?.name)) continue;
          throw result.reason;
        }
        const requested = new Set(batches[index]);
        for (const row of result.value) {
          const status = row.status;
          if (!requested.delete(row.ownerAlias) || row.statusKey !== expected.id || status?.id !== expected.id ||
            status.post !== expected.post || status.timestamp !== expected.timestamp || !status.author ||
            (["alias", "firstName", "lastName", "imageUrl"] as const).some(key => status.author[key] !== expected.author[key])) {
            throw new Error("Feed observation returned an unexpected, duplicate or inconsistent row");
          }
          maxJsonBytes = Math.max(maxJsonBytes, Buffer.byteLength(JSON.stringify(row), "utf8"));
          pending.delete(row.ownerAlias);
        }
      }
      samples.push({ elapsedMs: now() - started, observed: aliases.length - pending.size });
    }
    if (pending.size && now() - started < timeoutMs) await new Promise(resolve => setTimeout(resolve, Math.min(pauseMs, timeoutMs - (now() - started))));
  }
  return { complete: pending.size === 0, expected: aliases.length, observed: aliases.length - pending.size,
    elapsedMs: now() - started, maxJsonBytes, samples };
}
