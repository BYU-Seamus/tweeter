// AI-assisted: see AI-ATTRIBUTION.md
import { Status } from "tweeter-shared";

/** Functional convergence only. Never use retries to report acknowledgement/page latency. */
export async function waitForState<T>(operation: () => Promise<T>, accepted: (value: T) => boolean,
  timeoutMs = 120_000, intervalMs = 1000): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || !Number.isFinite(intervalMs) || intervalMs <= 0) {
    throw new Error("Polling requires positive finite timeout and interval");
  }
  const deadline = Date.now() + timeoutMs;
  do {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let value: T;
    try {
      value = await Promise.race([operation(), new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Timed out waiting for expected persistent API state")), Math.max(1, deadline - Date.now()));
      })]);
    } finally { clearTimeout(timer); }
    if (accepted(value)) return value;
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    await new Promise(resolve => setTimeout(resolve, Math.min(intervalMs, remaining)));
  } while (Date.now() < deadline);
  throw new Error("Timed out waiting for expected persistent API state");
}

/** Reject corrupted/looping pages before a later retry can hide them. */
export async function collectTimeline(load: (cursor: Status | null) => Promise<[Status[], boolean]>, size: number): Promise<Status[]> {
  const received: Status[] = [];
  let cursor: Status | null = null;
  for (let page = 0; page < 100; page++) {
    const result: [Status[], boolean] = await load(cursor);
    const [items, more] = result;
    if (items.length > size || (more && !items.length)) throw new Error("Invalid timeline page size or continuation");
    for (const item of items) {
      if (!item.id || (cursor?.id && item.id >= cursor.id)) throw new Error("Timeline IDs must be present, unique and strictly descending");
      received.push(item);
      cursor = item;
    }
    if (!more) return received;
  }
  throw new Error("Timeline exceeded bounded pagination");
}
