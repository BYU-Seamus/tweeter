# Asynchronous status processing

## Current state — December 7, 2026

This PR extracts journal-driven feed delivery and introduces a tested work-record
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

## Open design work and next slice

After owner review/merge, design and implement durable acceptance/dispatch into
the first queue behind injected contracts. Tests must demonstrate recovery from
a database commit followed by a failed queue publication without browser retry
or a live session. Decide the acceptance receipt/story-visibility contract and
the durable outbox/reconciliation mechanism together; do not acknowledge lost work.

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
