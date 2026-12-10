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
Current offline checks: **558 server / 32 suites**, **94 web / ten suites**,
**31 fixture / five suites** pass; all builds and script types pass. No browser
surface is enabled (`apps:[]`, `browsers:[]`); creating an in-app browser reports
`Browser is not available: iab`. Interactive browser checks remain owner work.

API Gateway documentation version **2026-12-10-asynchronous-api** is published to
dev and the actual fourteen-route export is saved. Current documentation parts
were already correct; the old published snapshot had overridden them in exports.
The matching sequence source/PDF now shows durable acceptance and independent
two-queue delivery, and was rendered and visually checked.

## Verified real fixture and posting CPU

The real fixture scope is `async-20261210`, author `@load-async-20261210-author`.
At **22:31:29.982 UTC**, all **10,000 member accounts** were created through the
public registration/follow APIs and every ordered follower page matched the full
expected set, with no duplicates, missing or foreign aliases. Author metadata was
read consistently: follower count **10,000**, followee count **0**, relationship
version **10,000**, history ready **true**. The measurement preflight separately
checks every active history membership before posting.

Private mode-0600 state remains `/tmp/tweeter-load-async-20261210.json`; no passwords
or tokens are in the repository. Bounded 500-member invocations resumed checkpoints
without resetting profiles, edges or counts. One earlier terminal interruption was
reconciled safely. Setup permits at most eight member operations only with verified
empty work queues/DLQs and no concurrent load posting; defaults remain sequential.

Users, sessions, follows and FolloweeIndex are temporarily **100 RCU/100 WCU**;
stories are **100 RCU/100 WCU** and feeds **1000 RCU/100 WCU**. The feed read increase
is solely for the all-recipient observer; feed writes remain capped at 100. Original
values were one for every table/index. Login and registration are temporarily
**2048 MiB**, originally 256. Restore authentication memory and temporary capacity
after verification/queue drain. Existing credentials are reused without copying.

An isolated history-mode post with one follower acknowledged in **1430ms** on a
cold posting function at 256 MiB. The reviewed `posting-cold-cpu-20261210` change
set deployed **1024 MiB** to PostStatusFunction. An immediately-after-login cold
sample took **1019ms**; a temporary 2048 MiB diagnostic took **1120ms**, so posting
returned to the source's 1024 MiB. These misses remain part of the evidence.

At 1024 MiB, a cold post from an already-loaded feed acknowledged in **937ms**
(Node 22.19.0, no new connection during post). Its Lambda log proves cold execution:
**417.61ms initialization + 201.99ms duration**. A warm sample took **260ms**.
This measures the normal loaded-feed composer context; it does not establish a
subsecond guarantee for a fresh connection. The 10k harness records its context
and actual runtime separately.

## Controlled recovery and permission checks

The first pause attempt was inconclusive because an old invocation had already
delivered the post. For the repeated probe, both stream dispatch and scheduled
recovery were disabled and old invocations were allowed more than 76 seconds to
drain. An isolated one-follower author's post was accepted, its session was logged
out and verified unauthorized at **21:40:46.138 UTC**, and a consistent read showed
the outbox marker present and exact recipient feed row absent. Invoking the actual
sweep function returned HTTP 200 without FunctionError. At **21:40:55.904 UTC**,
the feed row existed and the outbox marker was retired. A fresh reader session
verified the exact status once. Both triggers were restored and read back enabled.
No browser retry or live author session was used for recovery.

Seven IAM policy simulations produced the intended decisions: feed worker can
batch-write feeds but cannot put users; planner can send feed work but cannot
batch-write feeds; dispatcher can delete story outbox records but cannot receive
post-queue messages; sweeper can query stories. Positive execution is also covered
by the deployed flow and recovery probe. Negative decisions are simulations, not
assumed-role mutation tests or a complete organization/resource-policy review.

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

## Observed sustained-load failure and correction

The first four 10k posts passed while the table could use accumulated burst credit:
acknowledgements 950/261/210/125ms, all-row observation 24.0/17.5/18.5/13.8s.
The fifth request, `25f0a9ad-a848-446f-ae8c-31c1f922153c`, acknowledged in 131ms but
only **9,425 / 10,000** rows were observed at **180.004s**. This is a failed target.
CloudWatch showed feed-write throttling and six partial queue-record failures;
those records waited for the 180-second visibility timeout. A later exact-key
observation at **22:41:11.174 UTC** verified all 10,000 rows, proving eventual
recovery, not timely delivery.

`DynamoFeedDAO` previously retried returned UnprocessedItems but immediately
propagated a fully throttled SDK exception after the SDK's retries. It now retains
those same pending keys for bounded local retries for the three documented throttle
exception names, with capped jittered exponential backoff. Ten attempts remain a
hard limit; permanent errors still fail immediately and partial progress is never
acknowledged as complete. Regression tests cover each throttle name, stable keys,
unprocessed-only retries, permanent errors and bounded exhaustion. All **558 server
tests / 32 suites** and the server build pass.

The corrected bundle SHA-256 is
`800fcef3ea601e76e0771c3b39a30f18d7f94470988ef2176dafd5dee3cfa9e0`.
Reviewed change set `feed-throttle-retry-20261210` updates eighteen function bundles
and dependent API/recovery references; no table, bucket or queue changes/replacements.
Corrected sustained measurements remain pending until deployment completes.

## Still pending

Run corrected warm/sustained measurements, inspect worker/queue/throttle evidence
and restore temporary capacity/memory. Interactive browser checks remain pending
because no browser surface is available.
