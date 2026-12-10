# Asynchronous status processing

## Fixture and integration slice — December 10, 2026

Runtime source merged in PR #22. The next source slice adds the repeatable fixture
and required presenter test; [LOAD-FIXTURE.md](LOAD-FIXTURE.md) gives commands,
resumption, capacity prerequisites and explicit evidence limits.

Following the [design commandments](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/design-principles/ten-design-commandments.md),
the fixture separates private state persistence (`FixtureStateFile`), setup and
reconciliation (`seedFixture`) and command configuration/composition. The seed
loop depends on a narrow client API contract and an injected checkpoint function;
it does not create AWS clients or synthesize DynamoDB rows. Existing server
transactions continue to own accounts, counts, versions and membership intervals,
applying the [adapter/dependency guidance](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/abstracting-dependencies-adapter-dao/abstracting-dependencies-adapter-dao.md)
without adding a fixture-specific persistence model. Lost acknowledgements use
login and strong edge checks before another write. Terminal errors, inconsistent
counts, missing/duplicate recipients and failed checkpoints remain visible.

The [required presenter integration test](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4b/milestone-4b.md)
uses Jest/ts-mockito for the view only. A real injected StatusService uses the real
facade/HTTP path after login. It verifies `Successfully Posted!`, loading/message
cleanup and stored content, complete public author profile, exact ID/time and
repeat story reads. Existing failure tests retain input and suppress success.
The success toast intentionally replaces `Status posted!`; it means durable
acceptance rather than completed recipient delivery.

Functional feed tests wait for every scoped follower's complete exact-ID/DTO list
and use a still-following recipient as a completion witness after another unfollows.
Polling rejects unexpected API failures and has a deadline even for a stalled
read; pagination rejects missing, repeated or unordered IDs across page boundaries.
These helpers are not performance timers. The seed verifies the complete expected
10k author graph, while actual 10k feed-row coverage remains rollout work.

December 10: all builds and integration/script typechecking pass; **553 server,
94 web, 17 offline fixture and 30 live integration tests pass**. The fixture tests
include full synthetic 10k setup/rerun and bundled-command tests over local HTTP.
The live suite exercised the old synchronous dev deployment, verified read-only
as fourteen December 2 Lambdas; it does not validate deployed async workers. No
runtime deployment, capacity change, 10k live seed or performance claim occurred.

## Complete runtime source — December 9, 2026

The current passoff-focused runtime PR implements fast version-selected history
acceptance, atomic follow membership intervals, both queue workers, stream/scheduled
outbox dispatch, infrastructure and a guarded retained-audience migration tool.
See [ASYNC-RUNTIME.md](ASYNC-RUNTIME.md) for the current protocol, rollout and actual
validation/limitations. That runbook supersedes older snapshot-subsystem proposals
below. Source defaults queued acceptance off for a controlled history cutover;
there is no new AWS deployment or measured performance claim yet. Earlier sections
remain dated implementation history and do not require extra architecture PRs.

## Passoff-focused remaining scope — December 9 owner revision

The owner directed focus on passoff requirements after reviewing the prior PR
estimate. The revised target is three PRs after #21: (1) a working asynchronous
runtime with minimal necessary audience/membership changes and complete queue/
worker/recovery infrastructure; (2) the repeatable 10k fixture and required real
presenter integration test plus adapted live regressions; (3) deployment, measured
performance, required tuning and passoff evidence. A fourth is a contingency for
observed failures or review size, not a planned architecture phase.

This supersedes the older requirement below to build a standalone complete
versioned-snapshot subsystem next. Fast acceptance and correct follow-time
membership remain requirements. Choose the simplest supported audience protocol
while building the actual runtime, reuse existing components, and defer general
cache/rebuild frameworks and additional hardening. Full passoff targets and course
sources remain below. PR #21 is still awaiting owner review; this update changes
planning only and does not start the next feature PR.

## Chunk planning and delivery slice — December 9, 2026

PR #20 merged as `64a0dae`. This slice adds the planner and second-queue delivery
boundaries for retained inline-audience journals. It materializes immutable saved
chunks and publishes lightweight chunk references. Public HTTP remains synchronous;
no production composition, SAM/IAM, Lambda entry point, queue resource or deployment
is changed. The first queue still uses PostWorkReference. Its work handler can
compose the planner as `{ deliver: reference => planner.plan(reference) }`.
The second queue uses FeedChunkReference and FeedChunkWorkHandler.

```mermaid
flowchart LR
  J[Saved journal] --> P[PostingPlannerService]
  P --> C[Prepare immutable chunk]
  C --> Q[Publish chunk reference]
  Q --> K[Advance planning checkpoint]
  Q --> W[FeedChunkDeliveryService]
  W --> F[Deliver at most 25 feeds]
  F --> D[Advance chunk checkpoint]
```

### Boundaries and protocol

`PostingPlannerService` receives PostingPlanDAO, FeedChunkDAO and FeedChunkQueue.
It reads the canonical saved status/audience and never consults followers,
profiles, user sessions or credentials. It validates source identity, progress,
recipient uniqueness/bounds and the saved status ID, then prepares chunks of up
to 100 recipients. It handles at most 10,000 saved recipients / 100 chunks; these
are worker protocol bounds, **not raised API acceptance limits**.

A FeedChunkReference contains exactly authorAlias, requestId and chunkIndex
(0–99). Extra status, recipients, tokens or other fields fail validation. The
immutable chunk stores the complete saved status and its recipient slice, so a
delivery worker reads only that bounded row rather than repeatedly loading the
original full audience. Shared domain validation checks identity, recipient
bounds/uniqueness, delivered offset, stable status ID and a 300,000-byte serialized
chunk bound. The source snapshot/ordinary profiles keep actual chunks much smaller;
this is no write-unit or item-size performance claim.

Each chunk is durably prepared **before** its reference is sent. Planning advances
only after confirmed publication. Crashes between preparation, publication and
checkpointing leave the first-queue record retryable. A replay prepares the same
key/content, leaves existing delivered progress intact, and may resend the same
reference. A completed plan does not resend work. Conditional checkpoint races
accept a newer valid prefix, never a regressed/fractional/out-of-range offset.
The optional beforeChunk callback lets a future Lambda composition root stop
within its remaining budget; that failure propagates and retains the queue record.

FeedChunkDeliveryService uses injected chunk/feed DAOs. It writes at most 25 feed
rows before each per-chunk checkpoint, propagates incomplete/uncertain batches,
and accepts compatible newer progress after a race. Duplicate work and partial
batch retries reuse the saved status/recipient keys. Different chunks can finish
out of order without advancing each other's progress. Caller budget stops are
checked before every batch and retain prior checkpoints.

### Storage and retained-journal migration

No table/index/stream/capacity setting changes. The existing retained/encrypted
StoriesTable key schema remains ownerAlias / statusKey:

| Access pattern | Key and operation |
| --- | --- |
| Load canonical journal/plan | Strong GetItem: author / `!post#<requestId>` |
| Prepare immutable chunk | Conditional UpdateItem: author / `!feedchunk#<requestId>#<three-digit-index>`; set audience/progress only if missing, require identical audience on retry |
| Publish second-stage work | SQS SendMessage with a validated chunk reference only; require message acknowledgement |
| Advance publication prefix | Conditional UpdateItem on existing journal; change only top-level planning, one chunk at a time, bounded by source audience size |
| Load chunk for delivery | Strong GetItem of its exact chunk key; no full-audience read |
| Advance chunk delivery | Conditional UpdateItem on existing chunk, expected offset and batch/audience bounds; consistent reread on a conditional race |

The journal's optional top-level planning map is `{version: 1, chunkSize: 100,
nextChunk}`. Missing means zero for retained rows; unknown formats and corrupt
progress fail observably. Fixed chunk size/order and deterministic keys are part
of this version's protocol. A future layout change must explicitly version or
migrate it instead of changing the constant under existing work.

Legacy `posting.delivered` continues to mean the synchronous **whole-audience
prefix**, with no schema rewrite. When preparing each chunk, the planner seeds
its offset from that prefix, clamped to the slice. Existing completed recipients
are skipped; a concurrently advancing synchronous retry may cause harmless
stable-key replay. An already prepared chunk never has its progress reset by
planning retries. The planner accepts both retained synchronous and queued
journals without changing their deliveryMode or recreating their story/outbox.
It does not invent a new author/status or query today's follower graph.

Per-chunk delivered offsets now describe second-queue completion. This slice
**does not** rewrite the old posting.delivered field as an aggregate, and nextChunk
means published work, not delivered feeds. No new public completion API is exposed.
Feed reads still query precomputed rows. New `!feedchunk#` rows remain outside the
numeric public timeline range; all accesses use known keys, with no scans.

### Reuse, failures and operational limits

WorkRecords shares the identical decode/process/retain-failure loop across both
queue protocols. PostingWorkHandler's existing interface/behavior is preserved.
SqsWorkPublisher shares confirmed-send/SDK-error handling across the two concrete
queue adapters. Each protocol validates its own payload first. This is focused
reuse of actual duplicate behavior; services remain independent of AWS/events,
clients remain injected, and no generic job framework or inheritance tree is added.

Missing/corrupt journals/chunks, incompatible immutable preparation, failed queue
sends and checkpoint conflicts remain observable failures. Processing every record
continues on both sides of a failed record. Internal failure lists still require
future Lambda adapters to translate them to the configured event source's batch
failure response. First-queue acknowledgement must wait for plan completion;
second-queue acknowledgement must wait for chunk delivery. Configure retries,
visibility, redrive, retained DLQs and monitoring together. No such infrastructure
or automatic recovery trigger is installed by these dormant classes.

The conditional expected-offset policy follows the current
[AWS conditional-write idempotence guidance](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/WorkingWithItems.html).
Saved-audience planning preserves the course project follow-time semantics and
applies the same DAO/dependency-inversion, decomposition and explicit-error
principles linked in the earlier sections. Course 4B requirements were refreshed
from upstream December 9 and remain two queues, subsecond author/feed-page latency,
120-second 10k delivery, and at most 100 feed WCUs.

### Evidence and next task

December 9: the 424-test merged server baseline passed. After this slice,
**517 server tests / 27 suites**, **84 web tests / nine suites**, all three builds,
and integration/demo typechecking pass. Existing npm/Node and bundle-size warnings
remain. Tests cover invalid work/storage, all-record handling, immutable retry,
failed publication/checkpoint acknowledgement, competing progress, budget stops,
partial delivery, completed duplicates and retained 125-of-205 delivery migration.
A synthetic 10k saved journal traverses both real handlers/services, producing
100 chunks and 400 feed batches, then replays without additional writes. SDK and
DAO responses/state are mocked. This is offline correctness evidence; the fixture
was not accepted by the current API and no deployed throughput/latency is measured.

The remaining acceptance bottleneck is explicit: current journals still embed
all recipients, and HTTP still captures the audience synchronously under its
original 1,000-recipient/300,000-byte bounds. This slice does not remove that
record-size/capture-cost limit. After owner review/merge, the next task is to
replace inline acceptance audiences with references to immutable, complete,
versioned audience snapshots. Build/seal them against the author relationship
version/count, let acceptance conditionally select a complete matching version,
and have planning read its bounded chunks. Cover graph interleavings, incomplete
snapshots, lost acknowledgements and retained inline journals before wiring HTTP.
Precomputing/reusing a sealed current-version snapshot is the intended direction
for constant-size acceptance; delayed current-follower queries cannot substitute
for post-time membership. Queues/workers/recovery triggers, IAM, the real 10k seed,
presenter integration, reviewed deployment and measured performance follow.

## Durable acceptance and dispatch slice — December 8, 2026

PR #19 merged as `c122cc1`. The annotated `milestone-4a` tag points to
`77945e5`, its first parent: the state of main immediately before PR #19,
including the merged persistence work from PR #18. The Vite fix `4aafa09`
was part of PR #19's ancestry and therefore follows that tag.

The new internal acceptance path commits a story, frozen queued journal and
pending dispatch marker atomically. It returns `{ state: "accepted", requestId,
statusId }` after that commit, independently of SQS availability. This receipt
means the story and recoverable dispatch intent exist; it does not mean feeds
are complete. It is **not exposed by the current HTTP API**. `StatusService`,
`Services.ts`, DTOs, SAM, frontend messages and the deployed contract remain
synchronous. No dormant service is selected at production composition roots.

### Trust, audience and compatibility

`PostingAcceptanceService` accepts an internal, authorized, server-derived
snapshot. A future request coordinator must retain the existing content/size
validation, server identity/profile/time, complete audience capture and bounds
before calling it; do not pass a client DTO directly. The service copies its
input before awaiting and constructs initial zero progress and queued mode itself.
`DynamoStoryDAO.acceptPost` shares the existing story/journal transaction logic,
adding one conditional outbox put. The author relationship version/count check
is still in that transaction, so acceptance commits the same post-time audience
boundary as synchronous posting. No delayed current-follower query is substituted.
This preserves semantics but does not meet the 10k/one-second acceptance target.

Queued journals have `deliveryMode: "queued"`; absence means retained synchronous
format. `beginPost` rejects queued mode so it cannot accidentally make a queued
promise without an outbox. Duplicate queued requests return the canonical saved
status ID without recreating dispatch, changing the audience or resetting progress.
Changed content conflicts. A transaction race reads its durable winner; an
uncertain commit remains an error until a later retry discovers the committed
journal. Legacy journals are deliberately rejected by this new internal receipt
path and still resume through existing synchronous StatusService behavior.

### Access patterns and storage design

The existing StoriesTable schema stays `ownerAlias` / `statusKey`, with no new
index, TTL, stream or resource. Its retained/encrypted provisioned settings are
unchanged. These are internal rows, excluded from numeric public timeline ranges:

| Access pattern | Key/API and behavior |
| --- | --- |
| Accept prepared snapshot | One TransactWriteItems: user version/count condition plus conditional journal, story and dispatch-marker puts |
| Resolve duplicate receipt | Existing strongly consistent GetItem on author / `!post#<requestId>` |
| Discover pending publication | Strongly consistent Query of owner `!posting-outbox`, sort prefix `!dispatch#`, bounded to 1–100 rows with the existing scoped opaque cursor helper |
| Retire confirmed publication | DeleteItem of the exact marker; condition allows absent rows or an identical reference only |
| Complete feed delivery | Existing journal-driven delivery/checkpoint contract from PR #19 |

A marker sort key is `!dispatch#<base64url UTF-8 authorAlias>.<requestId>`.
The separator cannot occur in either encoded component, so legacy aliases do not
collide. Its only payload is a plain `{authorAlias, requestId}` reference.
No credentials, status text or follower array are copied into pending work.
Even a historical account named `!posting-outbox` cannot expose markers through
its story: numeric story keys and `!post#` journals remain disjoint from dispatch
keys. Outbox row payloads are validated against their keys; corruption is an
observable storage failure, not an omitted job. A malformed row can block its
page and needs operator repair/alerting before this path is enabled.

The small marker is intentionally co-located with the story/journal because it is
created in the same transaction and must be recovered with that accepted state.
A known-partition query avoids application scans and stream-retention dependence.
One outbox partition is a deliberate initial bound for this course workload;
posting RPS/backlog is unmeasured. Ten thousand *followers* is not ten thousand
outbox writes. Measure author posting load and shard/version this query protocol
before using it for higher-volume traffic. No new capacity estimate or compliance
claim follows from this design.

### Dispatch, errors and recovery

`PostingDispatchService` receives `PostingOutboxDAO` and `PostWorkQueue`. Each
invocation queries one bounded page and processes every returned reference.
It awaits queue publication before deleting its marker. Send or delete failures
retain the reference/error in its result and do not hide other records. A query
failure propagates; an impossible empty nonterminal page fails explicitly.
The caller must observe failures, continue the cursor to avoid starving later
work, and periodically restart sweeps from the beginning to retry retained work
and discover inserts before an earlier cursor.

`SqsPostWorkQueue` uses the SDK v3 SendMessage command with an injected reusable
client and a configured Standard queue URL. It sends the validated reference
only, requires a returned message ID, and converts SDK/missing-acknowledgement
failures to `QueuePublicationError` without exposing AWS details. The SQS client
matches the existing `3.1172.0` SDK release; its middleware and required shared
type/core patches are captured by the lockfile. A clean `npm ci` succeeds.

A crash before sending leaves a durable marker. A failed/uncertain send leaves
it for retry. A crash or failed delete after a successful send may publish the
same reference again; stable feed keys and journal checkpoints make that replay
safe. Concurrent dispatchers may also duplicate sends; marker deletion is
idempotent and accepted journals are never recreated by duplicate requests.
Ordering of independent posts is not promised by the Standard transport or the
outbox key order; feed ordering continues to use saved status IDs.

This applies the [AWS transactional outbox guidance](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html)
and [SQS message acknowledgement contract](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-queue-message-identifiers.html).
It also applies the course DAO/dependency-inversion, error-handling and testing
principles linked below. No SDK objects enter acceptance/dispatch services.
Unlike a best-effort send in an HTTP request, a retained marker survives process
loss. Recovery still requires an independently invoked dispatcher: **there is no
deployed automatic recovery trigger in this PR**. Deployment must include that
trigger, failure/backlog observability and first-queue delivery together before
queued acknowledgement is enabled. A stream trigger may provide prompt dispatch;
a persistent query sweep must cover outages beyond stream retention. IAM for
acceptance/outbox/query/delete/SQS and trigger configuration will be reviewed
with that infrastructure, not implicitly granted here.

### Verification and next slice

December 8: 424 server tests in 24 suites and 84 web tests in nine suites pass;
all three workspace production builds and integration/demo typechecking pass.
The 380-test merged server baseline passed before edits. Forty-four new cases
cover atomic transaction shape, scoped recovery queries/cursors, exact-marker
retirement, canonical/conflicting/legacy receipts, concurrent acceptance,
ambiguous commits, SQS failures and all-record dispatch. Real acceptance,
dispatch, work-handler and delivery services are composed with durable-state
collaborators in recovery tests; fresh service instances recover commit-before-
send, lost send acknowledgement and failed marker deletion without a browser
retry or token, producing complete duplicate-free feed keys. These are offline
checks with mocked storage/transport, not live AWS atomicity or throughput proof.

After owner-directed merge, implement bounded immutable audience chunks and the
planner's second-queue work/progress contract while preserving the acceptance-time
membership boundary and legacy journals. The eventual HTTP receipt/DTO switch
must wait for a justified scalable audience protocol, both queues/workers and
independent dispatch recovery wiring. The current all-recipient snapshot and
synchronous caps have not been raised. Infrastructure, 10k fixture, real presenter
integration test, deployment and measured performance remain subsequent slices.
No external API/sequence diagram was changed because its production flow is
unchanged; the internal storage/dispatch sequence is documented here.

## Prior delivery slice — December 7, 2026

PR #19 extracted journal-driven feed delivery and introduces a tested work-record
boundary. Public posting remains synchronous: authorization, content deduplication,
complete audience capture and transactional story/journal creation still precede
feed delivery; success still means delivery finished. Existing caps and the
20-second application budget remain. There are fourteen API Lambda bundles and
no SQS resources, producer, worker entry point or automatic recovery yet.
This is the first implementation slice, not evidence of 4B performance compliance.

The [4B specification](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4b/milestone-4b.md)
requires two queues, author acknowledgement and feed-page latency under one
second, complete delivery to 10,000 followers within 120 seconds, and at most
100 provisioned feed WCUs. The course
[architecture](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4b/PostStatusArchitectureDiagram-M4B.pdf)
and [activity diagram](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4b/PostStatusActivityFlowDiagram-M4B.pdf)
separate story acceptance, paged audience planning and feed delivery. Only the
last responsibility is extracted here. Existing external sequence/API diagrams
remain applicable because the request flow and deployed contract are unchanged.

## Implemented boundaries

- `PostWorkReference` validates and freezes an author alias/request ID pair.
  JSON has exactly those two fields; extra status, recipients or credentials are
  rejected. Request IDs reuse the existing domain rule. Aliases preserve the
  existing nonblank/100-byte account bounds rather than applying the newer
  registration character restriction retroactively to older stored accounts.
- `PostingDeliveryService` receives only `StoryDAO` and `FeedDAO`. It reloads the
  canonical journal by the reference, checks identity/progress consistency, then
  delivers the saved status to saved recipients in batches of at most 25.
  It never authorizes a session, rereads profiles/follows, or handles AWS events.
- `StatusService` retains acceptance and content-conflict checks, then delegates
  to the same delivery service using factory-provided DAO interfaces. The
  additional journal read ensures delivery resolves durable state. The caller
  supplies a before-batch budget check using its original request start time;
  delivery has no independent wall clock or HTTP error policy.
- `PostingWorkHandler` receives an injected `PostingWorkProcessor` interface and
  a list of transport records. It decodes/validates and awaits every record,
  accumulating each failed message ID and its original error, including malformed
  JSON and validation errors. It returns failures to its caller; it does not
  serialize errors or record bodies to logs. No production Lambda calls it yet.

These boundaries apply the course
[design principles](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/design-principles/design-principles.md),
[Principles of Software Design paper](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/design-principles/Principles%20of%20Software%20Design.pdf)
and [Ten Design Commandments](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/design-principles/ten-design-commandments.md):
validation lives with a named value, transport and delivery change independently,
and one delivery loop serves HTTP and future work processing. There is no new
persistence model, inheritance hierarchy or generic job framework.

The [DAO/Adapter guidance](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/abstracting-dependencies-adapter-dao/abstracting-dependencies-adapter-dao.md)
and [dependency inversion/Abstract Factory guidance](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/dependency-inversion-abstract-factory/dependency-inversion-abstract-factory.md)
are reflected in injected DAO contracts and the existing factory. DynamoDB keys,
conditional-write reconciliation, SDK exceptions/backoff, and warm AWS clients
remain in the existing adapters/composition root. No service creates an SDK or
concrete DAO. Tests substitute these interfaces without selecting AWS providers.

## Failure and concurrency semantics

Only a successful complete feed batch permits a checkpoint. The existing
`FeedDAO.deliver` contract throws if retries leave unprocessed writes; workers
must not acknowledge that work. A partial or ambiguous batch is replayed with
the journal's stable status ID and recipient keys. This overwrites identical
rows rather than adding duplicate feed entries. If checkpoint acknowledgement
is lost, a later journal read either skips committed progress or safely replays
that batch. Complete duplicates do no feed/checkpoint writes.

`StoryDAO.advancePost` conditionally advances the expected offset; its existing
adapter consistently rereads after a race and can return newer progress. The
service accepts a newer checkpoint within the saved audience, rejecting
nonintegral, regressing, or out-of-range results. Missing/mismatched journals and
invalid saved progress fail explicitly rather than becoming successful no-ops.
Storage/conflict errors propagate through the worker boundary. The synchronous
caller translates them to the existing 503 retry message; unexpected failures
remain observable through existing HTTP handling. Already committed writes are
never undone.

The [project overview](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/project-overview/tweeter.md)
requires follow-time membership. This slice preserves the existing transactional
version/count check and saved audience. Delivery does not recapture followers:
later follows receive future posts only, and unfollow does not remove history.
It queries known journal/feed partitions through DAOs, with no application scans
or read-time fanout.

The [SQS instruction/exercise](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/async-messaging-sqs/async-messaging-sqs.md)
and [FAQ](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4a/milestone-4-faq.md)
require processing every record. The handler preserves individual failures so a
future Lambda adapter can report them; returning this internal list directly
is **not** an SQS acknowledgement contract. Before adding that entry point,
consult current official Lambda/SQS guidance and configure partial-batch failure
reporting, visibility/redrive, bounded concurrency and observability together.

## Validation — December 7, 2026

The initial server baseline had 335 passing tests in seventeen suites; the two
empty scaffold suites failed only because they contained no tests. After this
slice:

- All shared/server/web production builds pass.
- Server Jest: **380 tests / nineteen suites pass** (45 new cases).
- Web Jest: **84 tests / nine suites pass**.
- Integration/demo TypeScript compilation passes.
- Existing npm/Node compatibility and web bundle-size warnings remain.

Tests follow the course [mocking/testing guidance](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/unit-testing-mocking/unit-testing-mocking.md):
Jest and ts-mockito isolate DAO/service collaborators; real Status/User objects
provide serialized data. Cases cover validation, all-record processing, saved
identity/audience, partial writes, duplicate retries, ambiguous checkpoints,
newer competing progress and caller budgets. Existing authorization fixtures now
make successful beginPost calls readable as durable journals. The lifecycle,
HTTP authorization/CORS, status, pagination and adapter regressions remain.
These are offline checks, not live transaction, deployment or latency evidence.
No AWS resources/data/capacity were inspected or changed in this slice.

Required course Markdown, linked exercises, the principles paper and both
architecture PDFs were read from the course repository. O'Reilly book/video
material was not accessed; accessible official notes/exercises supplied the
pattern guidance. The course clone under `/tmp` is a disposable reading aid.

## Original post-extraction roadmap (updated above)

The December 8 slice above implements the internal acceptance receipt and
durable outbox/dispatch boundary, including the failed-publication recovery
tests. Production wiring and the scalable audience protocol remain pending;
do not acknowledge queued work through HTTP before those pieces are present.

Before switching production posting, settle these related constraints:

1. Preserve post-time recipients when audience capture moves after acceptance.
   Reading current followers and checking their current version later cannot
   reconstruct past membership. Specify a durable snapshot or membership-history
   protocol with interleaving tests; the existing synchronous capture remains
   until its replacement is justified.
2. Replace the bounded all-recipient journal with chunked audience/progress and
   migration/recovery for retained rows. Do not raise today's synchronous limits
   to 10k. Keep this reference compatible or version the protocol deliberately.
3. Add the second-queue planner/delivery contracts and entry points, then SAM/IAM,
   retry/redrive/visibility and recovery wiring using relevant AWS skills and
   current official docs. Extend the hardcoded fourteen-bundle deployment packager.
4. Add the resumable scoped 10k fixture and real presenter integration test,
   intentionally reconcile the success-toast text, adapt live completion checks,
   then deploy with review and measure actual acknowledgement/feed latency,
   recipient coverage, item sizes and sustained capacity. Follow the
   [performance procedure](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4b/performance-test.md)
   and restore temporary capacity. No unmeasured compliance claim is warranted.
