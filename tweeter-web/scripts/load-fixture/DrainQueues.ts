// AI-assisted: see AI-ATTRIBUTION.md
export interface QueueCounts { visible: number; inFlight: number; delayed: number; }

/** Require repeated empty observations; report the wait separately from posting latency. */
export async function drainWorkQueues(read: (remainingMs: number) => Promise<QueueCounts[]>,
  options: { timeoutMs?: number; pauseMs?: number; now?: () => number } = {}) {
  const { timeoutMs = 60_000, pauseMs = 500, now = () => performance.now() } = options;
  const started = now();
  let empty = 0;
  while (now() - started < timeoutMs) {
    const states = await read(Math.max(1, timeoutMs - (now() - started)));
    if (!states.length || states.some(state => [state.visible, state.inFlight, state.delayed].some(value => !Number.isInteger(value) || value < 0))) {
      throw new Error("Missing or invalid queue observation");
    }
    empty = states.every(state => state.visible === 0 && state.inFlight === 0 && state.delayed === 0) ? empty + 1 : 0;
    if (empty >= 2) return { waitMs: now() - started, states };
    if (now() - started < timeoutMs) await new Promise(resolve => setTimeout(resolve, Math.min(pauseMs, timeoutMs - (now() - started))));
  }
  throw new Error("Known work queues did not drain before the next measurement");
}
