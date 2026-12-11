# Asynchronous runtime and rollout

Source implemented December 9, 2026, after PR #21 merged as `a559951`; deployed
and enabled December 10 after PR #23 merged. The existing development stack now
runs all eighteen functions and both queues. All 25 retained populated authors /
77 memberships were migrated before enablement. See
[ASYNC-VERIFICATION.md](ASYNC-VERIFICATION.md) for actual rollout, recovery and
measurement evidence and remaining checks. The template still defaults
`AsyncPostingEnabled=false` for a new controlled history cutover below.

## Acceptance and follow-time membership

With the flag enabled, `/status/post` keeps its existing request and response DTOs
and presenter-facing signature. A successful response means the story, author-scoped
journal and dispatch intent committed together. Followers' feeds complete later.
The web client may clear its saved intent on that durable acceptance. A lost HTTP
response can be retried with the same requestId/content to discover the saved post.
Different content still conflicts. Server authorization/profile/time/status IDs,
private feeds and public DTO privacy remain unchanged.

Acceptance stores `deliveryMode: "history"`, audienceVersion and recipientCount,
not an inline follower array. It reads the author metadata and conditionally checks
that version/count and history readiness in the story/journal/outbox transaction.
It never enumerates 10k followers in the HTTP request. This gives constant-size
acceptance work; actual subsecond latency still requires live measurement.

Follow/unfollow now commit four related writes: directional edge, actor followee
count, author follower count/version, and a membership interval. An author-version
condition serializes these writes with acceptance. Intervals use half-open bounds
`startVersion <= acceptedVersion < endVersion`, or no endVersion while active.
Unfollow closes an interval rather than deleting it; refollow creates a new one.
A later worker therefore sees who followed at acceptance even if the graph changes
before delivery. Only proven version races are retried automatically; uncertain
mutations retain the existing refresh/retry behavior and cannot double counters.

Membership uses the existing retained StoriesTable, under owner
`!audience#<base64url author>` and key
`!member#<base64url follower>#<16-digit start version>`. No new table, GSI,
snapshot cache or rebuild framework is introduced. Public story queries still use
a numeric key range, excluding history, journals, outbox and feed work chunks.
New registrations are history-ready. Existing populated authors must be backfilled
before queued acceptance; an unmigrated graph returns an explicit 503 instead of
accepting incomplete membership. An empty existing graph needs no recipient backfill.

## Both queues and independent recovery

```mermaid
flowchart LR
  A[Authenticated post] --> T[Story + versioned journal + outbox transaction]
  T --> S[Filtered stream dispatcher]
  T --> R[Scheduled outbox recovery]
  S --> Q1[Post work queue]
  R --> Q1
  Q1 --> P[Planner reads accepted membership version]
  P --> C[Immutable chunks, then confirmed publication]
  C --> Q2[Feed work queue]
  Q2 --> W[Feed worker: stable writes and checkpoints]
```

PlanPostingLambda selects at most 100 recipients per chunk from strongly
consistent known-partition history queries. Cursors end at the last **selected**
member, not the last evaluated candidate, so future follows cannot change chunk
boundaries on retry. The planner validates the captured total and stores version-2
progress (cursor, nextChunk, plannedRecipients, complete). Each chunk is persisted
before confirmed second-queue publication; only then does its planning checkpoint
advance. Zero-recipient and fully enumerated audiences need no trailing history
scan. Failure/uncertain acknowledgement leaves the first-queue record retryable.

DeliverFeedChunkLambda uses the reviewed per-chunk delivery service and successful
batches of at most 25. It reads its bounded saved chunk rather than the full graph.
Stable feed keys, immutable chunks and monotonic checkpoints preserve retries,
duplicate messages, out-of-order completion and lost responses. Workers never need
a browser retry, credentials in a message, or a still-live user session.

DispatchOutboxLambda processes only stream INSERTs in the outbox partition,
reporting failed sequence numbers. It retires a marker only after a confirmed first-
queue send. SweepOutboxLambda queries retained markers every minute and independently
recovers failures beyond stream retention. The sweep stops within its invocation
budget and starts a new sweep from the beginning next time. Stream retry/discard
and SQS redrive retain failed work for operator inspection; do not purge queues.

All SQS handlers process every record and return real ReportBatchItemFailures
responses. Payloads contain identity only. Application logs record failure counts,
not credentials, event bodies or private SDK messages. All work/DLQ queues use
SSE-SQS and a TLS-only denial policy. Work queues/DLQs retain messages for 14 days;
queues also have CloudFormation Retain policies. Source queues use maxReceiveCount
10, visibility 360 seconds for the 60-second planner and 270 seconds for the
45-second feed worker. Planning uses two consumers and batch size one; feed
delivery uses five consumers and five references sequentially per invocation, with
partial failures and a remaining-time reserve. For history-mode posts the planner schedules each chunk against the accepted post time,
allowing one second per 100 recipients. SQS message delays implement that schedule.
Each active consumer can write up to 100 units per second, using conservative
per-item byte sizes. The feed table is provisioned at 100 WCUs for passoff. Lower provisioned capacity still relies on DynamoDB retries. Stream parallelization is one per shard; the sweep is scheduled once a minute.

The verified account Lambda concurrency quota is only **10**. No reserved worker
allocations are made under this small account quota. SQS caps,
stream settings and the account quota bound work, but live testing must check
throttles and API availability. Requesting a quota increase is not part of this PR.

Four worker log groups retain 14 days of logs. DLQ and sweep-error alarms expose
failures in CloudWatch; notification destinations are not configured. Native queue
age/backlog, Lambda errors/throttles and table capacity metrics support passoff
monitoring. A published-plan checkpoint does not prove delivered feeds.

## Compatibility and ownership

Retained inline journals still use the reviewed legacy planner/delivery paths.
The original synchronous delivered prefix remains meaningful, and new chunk
progress never resets it or invents a replacement author/status. The source flag
can keep synchronous posting during rollout. If it is disabled after history
posts exist, retries of those accepted IDs return 503 until async acceptance is
re-enabled; their workers and durable recovery continue independently.

SDK implementations remain in adapters/composition roots. AwsDAOFactory selects
the history/async implementations; Services selects acceptance with the rollout
flag, and Workers reuses warm DynamoDB/S3/SQS clients. HTTP validation is shared
with the retained synchronous path. Worker roles receive the required table/queue
actions only. The stream data-read actions use the exact stream ARN. ListStreams
has no resource-level type in the [AWS service authorization reference](https://docs.aws.amazon.com/service-authorization/latest/reference/list_dynamodb.html),
so its read-only Resource `*` allow is restricted to the current region.
No KMS, replication, object-retention or other broad permissions suggested by the
baseline analyzer are added when the runtime does not use those features.

## Controlled development rollout — not performed yet

1. Verify STS account/region, current stack resources/code, Lambda quota and table
   capacity. Recheck against the intended `tweeter-users-dev` stack in us-east-1.
   Review a packaged change set and preserve retained storage/queues. Local lint
   and mock tests do not prove actual role enforcement or deployability.
2. Pause registration/follow/unfollow traffic during the initial writer cutover.
   Build shared/server code and package all **18** template-declared Lambda entries
   with scripts/prepare-deployment.py. Deploy first with AsyncPostingEnabled=false.
   Wait for every function update to finish and old relationship invocations to
   drain. Mixing old writers that delete edges without history with new writers
   is unsafe; do not enable queued acceptance during that window.
3. Backfill every retained author with followers before enabling queued posting.
   Set AWS_REGION, USERS_TABLE, FOLLOWS_TABLE and STORIES_TABLE from verified stack
   resources; FOLLOWER_INDEX defaults to FolloweeIndex. Use existing AWS CLI/SDK
   authentication, then run the explicit-author tool, for example:

   ```sh
   TWEETER_EXPECTED_ACCOUNT=697589240884 npm run migrate:audiences -- @known-author @another-author
   ```

   TWEETER_STACK_NAME defaults to tweeter-users-dev. The wrapper verifies STS
   account, selected stack table IDs, table region/account before any writes.
   It queries candidates, confirms strong edges, conditionally inserts missing
   intervals and marks readiness only if the captured version/count still match.
   It does not scan/reset tables, overwrite existing intervals or reopen closed
   memberships. Repeat with the same authors after index propagation/transient
   failures; retain any partial writes and inspect conflicting intervals. Keep
   the graph quiet during cutover/backfill. Existing graph counts/edges are not
   changed. New fixture accounts created after the cutover need no backfill.
4. Once history is verified, enable AsyncPostingEnabled=true through a reviewed
   stack update. Resume traffic and exercise the real API before performance tests.
   Roles, worker triggers, partial-failure settings, recovery and DLQs must be
   deployed together. A source merge alone does not enable or deploy anything.
5. For bounded passoff testing, provision appropriate reads/story writes and at
   most 100 feed WCUs. Template parameters TimelineReadCapacity, StoryWriteCapacity
   and FeedWriteCapacity permit tuning; defaults remain one to limit idle cost.
   Drain known work before restoring temporary capacity. Feed rows still include
   saved status/profile data, so measure actual item sizes and sustained write
   cost; a capacity setting alone cannot establish the latency requirements.

The deployed Swagger export and existing sequence PDF describe the prior live
runtime. Refresh them with actual deployment/performance evidence in the final
verification PR rather than claiming this un-deployed source is already live.

## Verification — December 9, 2026

- Merged baseline: 517 server tests. Current: **553 server tests / 31 suites**,
  **84 web tests / nine suites**; all shared/server/web production builds and
  integration/demo TypeScript compilation pass. Existing npm/Node and bundle-size
  warnings remain. The real HTTP handler is tested with session authorization and
  enabled acceptance; real stream/planner/feed handlers exercise 10k recipients
  through injected durable-state/queue collaborators. Tests are offline, not live
  AWS transaction, fixture or latency evidence.
- SAM CLI 1.174.1 lint passes; all eighteen Lambda entries build. The deterministic
  packager verifies its bundle set against the actual template, replacing the
  former fourteen-entry constant. The ~111 KB template requires S3 packaging.
- IAM Policy Autopilot 0.4.0 analyzed all sixteen runtime SDK call-site files with
  account 697589240884, region us-east-1, and dynamodb/s3/sqs hints. Its generated
  baseline inventory was reviewed against actual per-role use; wildcard resource,
  replication, unused KMS and object-retention suggestions were not adopted.
  Analysis generated no IAM resources or policy uploads.
- With owner approval, guardpycfn 0.1.0 was installed only under /tmp. Its engine
  was checked with known failing/passing input. Forty-two official managed rule
  files were run against fresh baseline and runtime offline SAM transforms;
  registry revision `7f7340c26ae5d5e8874651dbffeb12e0e9f505b6`.
  Baseline: **14 pass / 6 fail / 22 skip**. Runtime: **18 pass / 10 fail / 14 skip**.
  These counts are rule files, not distinct resource findings. This is **not a
  compliance pass**. Full temporary results are /tmp/tweeter-runtime-guard-results.json.

The six failing baseline rule categories are API stage access logging, a billing-
mode rule that demands on-demand (incompatible with this course's provisioned
requirement), inline policies, reserved concurrency, Lambda function-level DLQs
and VPC placement. Existing failures remain; new workers use event-source redrive
and public AWS service endpoints instead of adding VPC/async-function DLQs solely
to satisfy a generic rule. Four additional failing categories are documented
choices: SSE-SQS rather than KmsMasterKeyId, default encrypted CloudWatch logs
rather than customer-managed KMS, visible alarms without notification actions,
and the necessary region-restricted ListStreams wildcard resource. No template
suppression hides these findings.

Historical pre-rollout, read-only official AWS MCP checks verified account 697589240884/us-east-1,
UPDATE_COMPLETE stack with 52 resources, fourteen deployed functions and account
concurrency 10. The posting function was last modified December 2, code SHA-256
`i/aqCI1Ag8l45DBgjbJ01qq8dvfK5uTlzf1ksswRzLU=`. At that pre-rollout checkpoint no resources, code, capacity,
policies, data, migrations, change sets or quotas had changed. The December 10
rollout and scoped live verification are recorded separately in ASYNC-VERIFICATION.md.

The repeatable fixture and required presenter integration suite merged in PR #23.
The active rollout PR completes live measurements and reviewable evidence; owner
interactive browser checks and final passoff review remain separate. No additional
architecture phase is a prerequisite.
