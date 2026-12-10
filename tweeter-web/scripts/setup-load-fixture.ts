// AI-assisted: see AI-ATTRIBUTION.md
import { open, realpath, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { ServerFacade } from "../src/network/ServerFacade";
import { FixtureStateFile, validateIdentity } from "./load-fixture/FixtureState";
import { seedFixture } from "./load-fixture/SeedFixture";

async function main() {
  if (process.argv.slice(2).join(" ") === "--help") {
    console.log(`Create/resume a scoped follower fixture through the deployed API.
Required: TWEETER_API_URL, TWEETER_LOAD_SCOPE, TWEETER_HISTORY_WRITERS_READY=true.
Set readiness only after verifying all deployed registration/follow writers record history.
Optional: TWEETER_LOAD_FOLLOWERS (10000), TWEETER_LOAD_MAX_MEMBERS (all remaining),
TWEETER_LOAD_PAUSE_MS (1000 between requests), TWEETER_LOAD_STATE (private path outside checkout).
TWEETER_LOAD_CONCURRENCY (1; range 1–8 after reviewing temporary capacity and Lambda quota).
Above four requires TWEETER_LOAD_QUEUES_DRAINED=true and no concurrent load posting.
TWEETER_LOAD_RETRY_DELAY_MS (5000; use shorter bounded retries only with sufficient capacity).
Keep the state file to resume; never copy its password into Git or logs.
Use a new scope if state is lost. See docs/LOAD-FIXTURE.md for rollout and capacity prerequisites.`);
    return;
  }
  if (process.argv.length > 2) throw new Error("Use --help for configuration");
  if (process.env.TWEETER_HISTORY_WRITERS_READY !== "true") throw new Error("Verify deployed history writers before seeding");
  const identity = { apiUrl: (process.env.TWEETER_API_URL ?? "").replace(/\/$/, ""), scope: process.env.TWEETER_LOAD_SCOPE ?? "",
    followers: Number(process.env.TWEETER_LOAD_FOLLOWERS ?? 10000) };
  validateIdentity(identity);
  const maxMembers = Number(process.env.TWEETER_LOAD_MAX_MEMBERS ?? identity.followers);
  const pauseMs = Number(process.env.TWEETER_LOAD_PAUSE_MS ?? 1000);
  const concurrency = Number(process.env.TWEETER_LOAD_CONCURRENCY ?? 1);
  const retryDelayMs = Number(process.env.TWEETER_LOAD_RETRY_DELAY_MS ?? 5000);
  if (!Number.isInteger(maxMembers) || maxMembers < 1 || !Number.isFinite(pauseMs) || pauseMs < 0 ||
    !Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8 || !Number.isFinite(retryDelayMs) || retryDelayMs < 100) throw new Error("Invalid fixture limits");
  if (concurrency > 4 && process.env.TWEETER_LOAD_QUEUES_DRAINED !== "true") throw new Error("Drain worker queues before high-concurrency fixture setup");
  const path = resolve(process.env.TWEETER_LOAD_STATE ?? join(tmpdir(), `tweeter-load-${identity.scope}.json`));
  const root = await realpath(process.env.TWEETER_SOURCE_ROOT ?? process.cwd());
  const location = join(await realpath(dirname(path)), basename(path));
  const within = relative(root, location);
  if (!within || (!within.startsWith(`..${sep}`) && within !== ".." && !isAbsolute(within))) {
    throw new Error("Private fixture state must be outside the repository");
  }
  // One runner per state file. After a crash, inspect the recorded PID before removing a stale lock.
  const lock = await open(`${path}.lock`, "wx", 0o600);
  try {
    await lock.writeFile(JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }) + "\n");
    const file = new FixtureStateFile(path, identity);
    const state = await file.loadOrCreate();
    const nativeFetch = globalThis.fetch;
    // Scope request timeouts to this Node process, including response body consumption.
    globalThis.fetch = (input, init) => nativeFetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(40_000) });
    try {
      const result = await seedFixture(new ServerFacade(identity.apiUrl), state, next => file.save(next), { maxMembers, pauseMs, concurrency, retryDelayMs },
        next => { if (next % 100 === 0) console.log(`Confirmed ${next}/${identity.followers} scoped followers`); });
      console.log(JSON.stringify({ apiUrl: identity.apiUrl, scope: identity.scope, authorAlias: `@load-${identity.scope}-author`,
        confirmedMembers: result.state.nextMember, expectedFollowers: identity.followers,
        graphVerified: result.complete, verifiedAt: result.state.verifiedAt, privateStateFile: path }));
    } finally { globalThis.fetch = nativeFetch; }
  } finally { await lock.close(); await unlink(`${path}.lock`); }
}

main().catch(error => {
  // Do not print raw API/JSON errors: responses or a malformed private file could contain credentials.
  console.error(`Fixture setup failed (${(error as { statusCode?: number }).statusCode ?? (error as NodeJS.ErrnoException).code ?? "configuration/state/network"}). Preserve the private state; check --help, rollout prerequisites and any stale lock before retrying.`);
  process.exitCode = 1;
});
