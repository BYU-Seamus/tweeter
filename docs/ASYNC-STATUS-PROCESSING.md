# Asynchronous status processing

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
