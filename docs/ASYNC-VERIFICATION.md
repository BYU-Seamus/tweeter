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

## Completed writer rollout and functional verification

The corrected cutover reached **UPDATE_COMPLETE**, with **83 stack resources**
and all **18 functions Active/Successful** on code SHA-256
`33WHWCFYpaQyciVTy3ug78YaeGGruUdeSI5MBeLc7Vw=` (base64). All functions were
verified with async disabled before migration. The first migration invocation hit
the MCP's 100-call budget; conditional writes and readback safely resumed in
explicit-author batches rather than resetting partial state.

All **25 retained populated authors / 77 active memberships** were backfilled and
read back consistently. Counts and relationship versions match the original
inventory; every history member is unique, active and valid at the stored version.
Graph writers returned to their prior unreserved state at **21:06:16 UTC**.
Change set `enable-async-posting-20261210` then enabled async acceptance through
18 function environment updates and dependent API/recovery references, with no
stateful resource changes. The stack is **UPDATE_COMPLETE**.

All **30 real integration tests / three suites pass against the enabled runtime**,
including the actual presenter/notification/story path, every scoped follower's
exact feed DTOs, retries, private-feed denial, follow/unfollow semantics and CORS.
Current offline checks: **554 server / 32 suites**, **94 web / ten suites**,
**27 fixture / four suites** pass; all builds and script types pass. No browser
surface is enabled (`apps:[]`, `browsers:[]`); creating an in-app browser reports
`Browser is not available: iab`. Interactive browser checks remain owner work.

API Gateway documentation version **2026-12-10-asynchronous-api** is published to
dev and the actual fourteen-route export is saved. Current documentation parts
were already correct; the old published snapshot had overridden them in exports.
The matching sequence source/PDF now shows durable acceptance and independent
two-queue delivery, and was rendered and visually checked.

## Fixture and tuning in progress

The real fixture scope is `async-20261210`, author `@load-async-20261210-author`.
Private mode-0600 state is `/tmp/tweeter-load-async-20261210.json`. It passed
**2,288 confirmed members** before the current bounded batch. Terminal process
interruption at member 1,788 was reconciled from the checkpoint; no profiles,
counts or edges were reset. Use bounded 250–500 member invocations to avoid long
terminal lifetimes. Do not declare this fixture verified until all 10k members and
the complete author graph pass the final check.

Users, sessions, follows and FolloweeIndex are temporarily **100 RCU/100 WCU**;
story/feed capacity is also temporarily **100 RCU/100 WCU**. Original values were
one for every table/index. Login and registration are temporarily **2048 MiB**,
originally 256. Restore both memory settings and all temporary capacity after
verification/queue drain. Existing credentials are reused without copying them.
Live registration duration fell from about three seconds to about 430ms; setup
also avoids intentionally failed bcrypt logins for new members. Setup permits up
to eight member operations only with verified empty work queues/DLQs and no load
posting; defaults stay sequential with conservative pacing/retry delays.

An isolated history-mode post with one follower acknowledged in **1430ms** on a
cold posting function at 256 MiB. This misses the acknowledgement target. The
source now allocates **1024 MiB** to PostStatusFunction for cold SDK/session CPU;
deployment and separate cold/warm measurements of that tuning remain pending.
The first controlled recovery attempt was inconclusive: its feed was already
present before manual invocation despite stream/schedule pause, consistent with
an in-flight invocation. Both triggers were restored immediately. Repeat after
draining the old invocation; do not count that attempt as forced-recovery proof.

## Repeatable measurements

`npm run fixture:measure` uses the completed private fixture state and verified
`AWS_REGION`, `TWEETER_EXPECTED_ACCOUNT`, `USERS_TABLE`, `STORIES_TABLE`,
`FEEDS_TABLE`, `POST_WORK_QUEUE_URL`, `FEED_WORK_QUEUE_URL`, `TWEETER_API_URL` and
`TWEETER_LOAD_SCOPE`. Optional
`TWEETER_MEASURE_RUNS` accepts 1–12 and `TWEETER_MEASURE_OUTPUT` selects a local
report directory (default `/tmp/tweeter-measure-<scope>`). It never changes capacity.

The command checks table account/region, provisioned feed WCUs <=100, author
readiness/count and **every** expected active history member before posting.
Two consecutive empty work-queue snapshots are required before each run; queue
wait time is recorded separately. The author opens the feed before using the
composer, matching normal UI context without warming PostStatus. One unretried
HTTP call determines acknowledgement latency. The accepted history
journal must match the saved story, audience version and full fixture count.
Bounded consistent BatchGet reads observe every exact recipient/status key, verify
content/time/profile and keep missing or unprocessed keys unconfirmed. Reports
record observed completion upper bounds, progress samples and conservative full
JSON item-size bounds. Authenticated feed-page timings are separate requests;
login/retry time is not reported as page latency. API samples must expose the
accepted post and retain descending, duplicate-free page IDs. Reports record the
actual Node version; run `node scripts/measure-load.cjs` from the intended Node 22
shell if the frontend's legacy Node package shadows it inside npm scripts.
The local SDK reads share the
HTTP client's monotonic clock; other rollout AWS operations use official MCP.

Use successive warm/drained runs and worker/queue/table metrics to distinguish
burst credit from sustained provisioned throughput. A completed plan, an empty
queue snapshot or one sampled feed cannot substitute for all-recipient evidence.
Report failed targets honestly and inspect retained work before retesting.

## Still pending

Finish and verify the real 10k fixture, deploy/measure the posting-memory tuning,
repeat controlled recovery after trigger drain, run warm/sustained measurements,
inspect worker/queue/throttle evidence and restore temporary capacity/memory.
Interactive browser checks remain pending because no browser surface is available.
