# Asynchronous rollout and measured verification

Work in progress, December 10, 2026. This record distinguishes completed actions
from pending measurements; it is not a passoff or performance claim.

## Preflight and cutover

- PR #23 merged as `24b7ad5`; work is on `feature/async-rollout-verification`.
  Continue focused commits of at most a few related files, including attribution.
- Official AWS MCP checks confirmed account `697589240884`, `us-east-1`, stack
  `tweeter-users-dev`, API `https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev`,
  fourteen old December 2 functions, all five existing tables at 1 RCU/1 WCU and
  a total account Lambda concurrency quota of 10.
- No CloudTrail trail is configured. Management event history is available, but
  durable audit retention is unverified; no audit configuration was changed.
- Shared/server builds and SAM lint passed. Fresh offline SAM transforms and the
  existing 42 scoped Guard rules gave baseline and candidate **18 pass / 10 fail /
  14 skip**, retaining the documented exceptions in ASYNC-RUNTIME.md.
- Deterministic eighteen-function ZIP SHA-256:
  `df7587582158a5a432722553cb7ba0efc61a7861abb9475e488e4c05e2dced5c`.
  Artifacts are in the existing SAM artifact bucket, prefix
  `tweeter-users-dev/async-runtime/`. No credentials are packaged.
- Registration/follow/unfollow functions were paused with reserved concurrency
  zero at **20:50:27 UTC** after verifying all three were previously unreserved.
  Their prior timeout was ten seconds; old invocations were allowed to drain.
  Restore the prior unreserved state after the writer cutover and migration.
- First change set `async-runtime-cutover-20261210` rolled back: SQS rejects a
  single policy statement listing five resources. `DescribeEvents` with failed
  events reported only `WorkQueueTlsPolicy` as an actionable failure. Tables were
  preserved; rollback completed. Retain policies can leave initial empty queues/
  log groups outside the stack; do not purge or delete them blindly.
- Corrected template uses one TLS denial policy per queue. Its focused regression,
  SAM lint and scoped Guard checks pass with unchanged finding categories. Template
  SHA-256: `2ffc87772dd59a20d72299c9a88e666471b68933bcfa617865368cb56c463b09`.
- Second change set `async-runtime-cutover-v2-20261210` was reviewed and executed:
  32 additions, 37 modifications, one superseded API deployment removal, no table/
  bucket replacement. Async posting stays **false**. Story/feed capacity is
  temporarily provisioned at 100 reads and 100 writes; restore bounded test capacity
  to the original values only after all work drains.
- A one-time administrative inventory projected only public alias, follower count,
  relationship version and readiness from 82 existing users. It found **25 populated
  authors / 77 active edges** for explicit-author migration. This scan discovers
  migration targets; application and migration recipient reads remain keyed queries.

## Repeatable measurements

`npm run fixture:measure` uses the completed private fixture state and verified
`AWS_REGION`, `TWEETER_EXPECTED_ACCOUNT`, `USERS_TABLE`, `STORIES_TABLE`,
`FEEDS_TABLE`, `TWEETER_API_URL` and `TWEETER_LOAD_SCOPE`. Optional
`TWEETER_MEASURE_RUNS` accepts 1–12 and `TWEETER_MEASURE_OUTPUT` selects a local
report directory (default `/tmp/tweeter-measure-<scope>`). It never changes capacity.

The command checks table account/region, provisioned feed WCUs <=100, author
readiness/count and **every** expected active history member before posting.
One unretired HTTP call determines acknowledgement latency. The accepted history
journal must match the saved story, audience version and full fixture count.
Bounded consistent BatchGet reads observe every exact recipient/status key, verify
content/time/profile and keep missing or unprocessed keys unconfirmed. Reports
record observed completion upper bounds, progress samples and conservative full
JSON item-size bounds. Authenticated feed-page timings are separate requests;
login/retry time is not reported as page latency. The local SDK reads share the
HTTP client's monotonic clock; other rollout AWS operations use official MCP.

Use successive warm/drained runs and worker/queue/table metrics to distinguish
burst credit from sustained provisioned throughput. A completed plan, an empty
queue snapshot or one sampled feed cannot substitute for all-recipient evidence.
Report failed targets honestly and inspect retained work before retesting.

## Still pending

Confirm second cutover completion, migrate all 25 retained populated authors,
verify readiness/count/version/history, enable async acceptance, restore graph
writers, create and verify the real 10k fixture, run actual API/browser and
warm/sustained measurements, inspect worker/queue/throttle evidence, restore
temporary capacity, and refresh the deployed API export and sequence PDF.
