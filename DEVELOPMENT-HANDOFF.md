# Tweeter development handoff — milestone 4B

Updated December 9, 2026 (America/Denver).

## Start here: current review gate

PR #20 merged as `64a0dae`. The next slice is implemented on
`feature/chunked-feed-planning`, based on that merged main.
[PR #21](https://github.com/BYU-Seamus/tweeter/pull/21) is open against `main`,
awaiting owner review. Implementation commit: `d57d4f2`. Inspect `gh pr view` for
current status/reviews. **Stop for owner review after opening this PR; do not self-merge or
automatically start another slice.** The owner handles submission/passoff.

Read the December 9 section of
[docs/ASYNC-STATUS-PROCESSING.md](docs/ASYNC-STATUS-PROCESSING.md) for protocol,
access patterns, evidence and the acceptance bottleneck that remains.

- PostingPlannerService reads the saved inline journal through PostingPlanDAO,
  prepares immutable <=100-recipient chunks, publishes reference-only work to
  FeedChunkQueue, then advances a versioned monotonic planning checkpoint.
- DynamoFeedChunkDAO stores hidden `!feedchunk#` rows in StoriesTable with
  immutable saved status/recipients and independent delivered offsets. Repeated
  preparation cannot reset progress or replace content. Delivery reads just its
  own chunk and checkpoints successful batches of at most 25.
- FeedChunkReference validates author/request/chunk identity only. New second-
  queue handler/adapter share the existing record-loop/send-ack policy; SDK and
  event details remain outside business services. Existing worker contracts pass.
- Retained journals start at implicit planning offset zero. Their original
  synchronous delivered prefix seeds each newly prepared chunk's progress;
  retries preserve identity/audience and allow chunks to finish out of order.
  The original posting.delivered remains a synchronous prefix, not a queued
  aggregate. Planning completion means publication, not feed completion.

All this remains outside production composition. HTTP is still synchronous;
source still has fourteen API Lambdas and no SQS resources/worker entry points.
There is no API cap increase, infrastructure/IAM change, live AWS mutation,
deployment, real 10k seed or measured performance evidence in this slice.

December 9: merged server baseline 424 tests passes; final **517 server tests /
27 suites**, **84 web tests / nine suites**, all three builds and integration/demo
TypeScript compilation pass. New tests exercise both real handlers/services over
a synthetic 10k saved journal: 100 chunks, 400 feed batches, complete coverage
and no extra writes on duplicate work. Storage/SQS are mocked, so this proves
orchestration behavior only. Existing npm/Node and bundle warnings remain.
Attribution and source packaging are updated for review.

## Owner-directed scope revision — passoff first

On December 9 the owner explicitly requested focus on passoff requirements and
re-evaluation of the remaining work. This revision supersedes the earlier
mandatory standalone audience-snapshot PR and the five-PR estimate. Target
**three more PRs after #21**, allowing a fourth if measured failures or review
size require it. Do not create extra abstraction/reliability projects merely to
complete the earlier roadmap.

1. **Working asynchronous runtime.** After owner-directed merge of #21, branch
   from updated main and connect acceptance, both queues, planner/feed workers,
   retry/failure reporting, existing outbox recovery, narrow IAM and deployment
   packaging. Resolve the minimum audience storage/membership protocol needed to
   keep acceptance fast and preserve the project's follow-time behavior as part
   of this working path. Do not build a general snapshot cache/rebuild framework
   as a prerequisite. Reuse reviewed components and keep migration limited to
   actual retained data. Do not query 10k followers in the HTTP request or merely
   raise synchronous limits. Prepare a runnable, tested end-to-end change.
2. **Required fixture and integration verification.** Add the repeatable scoped
   10k user/follower seed, required real PostStatusPresenter login/post/toast/story
   test, and adapt existing deployed checks to bounded asynchronous completion.
   Intentionally reconcile the required success message. Keep useful regressions.
3. **Live passoff verification.** Review/deploy the development change, run real
   functional checks, measure acknowledgement and feed-page latency under one
   second and all 10k recipients within 120 seconds at <=100 provisioned feed
   WCUs. Tune actual bottlenecks, repeat to rule out burst-credit artifacts,
   restore temporary capacity and finish attribution/evidence/source packaging.

Preserve authentication, privacy, stable request/status IDs, follow-time behavior,
explicit failed work and the owner-review/no-self-merge workflow. Keep the existing
recovery components that help deliver the pipeline; defer additional hardening,
general cleanup and architecture work unless a requirement or observed failure
makes it necessary. No additional feature implementation is authorized by this
planning update before the current PR's owner-review gate is satisfied.

The annotated `milestone-4a` tag remains published at `77945e5`, PR #19 merge's
first parent (main immediately before that PR). The Vite fix `4aafa09` and all
prior attribution/handoff commits remain preserved in main history.

## Establish the current working state; preserve existing work

- Repository: https://github.com/BYU-Seamus/tweeter. PRs #16–#20 are merged.
  Before creating another PR, fetch origin, inspect actual branch/review state,
  and address reviews on the current branch's PR. Default PR base is `main`.
- Run `git status --short --branch` and inspect applicable AGENTS.md. Preserve
  owner work, attribution reviews and this handoff. Never reset/clean the checkout,
  force-push, rewrite pushed history, push directly to main or self-merge.
- The six original empty scaffolds are implemented since PR #19. Do not recreate
  or overwrite them. The current slice adds saved-audience chunk planning/delivery; inspect actual tests before changing behavior.
- No subagents unless explicitly requested. Temporary `/tmp` reading/test aids
  and generated archives are disposable, not portable project dependencies.

## Required external reading: specifications and course guidance

**Course GitHub home:** https://github.com/BYU-CS-340/softwaredesign.
Its README links to Tweeter specifications and the `instruction/` materials.
Read the following before making architectural changes, following relevant linked
notes/exercises rather than relying only on a remembered pattern name.

| Read | Why it is required |
| --- | --- |
| [Milestone 4B specification](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4b/milestone-4b.md) | Current requirements, testing, rubric and passoff guidance |
| [Tweeter project overview](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/project-overview/tweeter.md) | Domain, authentication, pagination and follow-time feed semantics |
| [4B performance test](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4b/performance-test.md) and [Milestone 4 FAQ](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4a/milestone-4-faq.md) | Load procedure, burst-capacity pitfalls and queue/batch troubleshooting |
| [Design principles](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/design-principles/design-principles.md) and [Ten Design Commandments](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/design-principles/ten-design-commandments.md) | Simplicity, decomposition, abstractions, dependencies, testability and error handling; read the linked Principles of Software Design paper too |
| [Abstracting dependencies, Adapter and DAO/DTO](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/abstracting-dependencies-adapter-dao/abstracting-dependencies-adapter-dao.md) | Keep AWS/storage implementation details behind project interfaces |
| [Dependency Inversion and Abstract Factory](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/dependency-inversion-abstract-factory/dependency-inversion-abstract-factory.md) | Inject dependencies and select implementations at composition roots |
| [Asynchronous Messaging and SQS](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/async-messaging-sqs/async-messaging-sqs.md) | Two-stage messaging, exercises and current AWS reference links |
| [Unit Testing with Mocks and Spies](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/unit-testing-mocking/unit-testing-mocking.md) | Jest/ts-mockito collaboration testing; distinguish unit and live integration tests |

Also consult the course [post architecture](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4b/PostStatusArchitectureDiagram-M4B.pdf)
and [activity diagram](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4b/PostStatusActivityFlowDiagram-M4B.pdf).
If a GitHub preview fails, use Raw or `gh api` against the same repository. If a
linked book/video requires a course login, use the accessible official notes,
exercises and linked AWS documentation; record that access limit without
pretending to have read it or stopping all implementation.

Read local `AI-ATTRIBUTION.md`, `docs/PERSISTENT-TIMELINES.md`,
`docs/PERSISTENCE-STORAGE.md`, `docs/ACCOUNTS-AND-SESSIONS.md`,
`docs/PERSISTENT-FOLLOWS.md`, and `docs/PERSISTENCE-VERIFICATION.md` before changing
those behaviors. `docs/PERSISTENCE-PLAN.md` contains the completed owner-approved
4A design/principles; its old branch dates and approval gates do not block 4B.

## Apply the course principles in the implementation

The course's design guidance is an implementation constraint, not an optional
reference list. Make the following visible in the code, tests and review notes:

- **Simplicity and useful abstractions:** give work references, posting state and
  errors clear domain names and validated types. Avoid passing loose AWS-shaped
  dictionaries through services or adding a framework for two workers.
- **Single responsibility and decomposition:** request/SQS handlers decode,
  validate and serialize; services coordinate business rules; adapters execute
  storage/queue operations. Separate acceptance, audience planning and feed
  delivery. Do not make StatusService, one Lambda, or one DAO own all three.
- **Dependency inversion and information hiding:** business code depends on
  queue/storage contracts. Put SQS commands, DynamoDB keys, SDK retries and
  transport exceptions in concrete adapters. Extend the existing factory or a
  focused injected collaborator; construct AWS implementations only at Lambda
  composition roots. Reuse warm clients and never instantiate an SDK in a service.
- **Focused reuse:** share identical validation, authorization, paging or retry
  policy through small collaborators. Keep message transport failures distinct
  from business conflicts. Use composition; introduce inheritance/generics only
  when actual repeated behavior justifies them. Preserve presenter signatures
  and DTO/domain separation unless a coordinated contract change is necessary.
- **Testability:** inject storage, queues and time where relevant. Use Jest and
  @typestrong/ts-mockito to exercise observable behavior and failures, with real
  Status/User objects for serialization. Unit tests isolate external boundaries;
  the required presenter integration test must actually call the deployed API.
- **Explicit errors:** preserve safe user messages and HTTP/CORS contracts, and
  let worker failures remain retryable/observable. Never swallow a failed queue
  send or incomplete batch, report successful delivery after dropping records,
  or hide a lost job with an unconditional success response.
- **Access-pattern design:** query known partitions/indexes, preserve conditional
  writes/count invariants and stable feed keys. Precompute feeds; do not move
  fanout into feed reads or use table scans as an application shortcut.

In `docs/ASYNC-STATUS-PROCESSING.md`, cite the relevant course pages and explain
how the actual class/interface boundaries and failure handling apply them. Each
PR should state the design decisions and relevant validation. Do not add patterns
just to name them, or claim design/performance compliance without evidence.

## 4B completion criteria

Verified against the specification December 7; recheck upstream before passoff.

| Requirement | Target |
| --- | --- |
| Author-perceived posting latency | Less than one second |
| Every follower receives a post, for authors with up to 10,000 followers | Within 120 seconds |
| Client-perceived latency for each feed page | Less than one second |
| Feed update architecture | Two SQS work queues; update feeds when posts are written |
| Feed table write capacity | No more than 100 provisioned WCUs |
| Repeatable fixture | About 10,000 users, including one author with at least 10,000 followers |

The new Jest/ts-mockito integration test must log in, submit through the actual
PostStatusPresenter, verify its success notification, fetch the author's story,
and verify the stored post details. Preserve useful existing regressions. Work
incrementally; 4B has no fixed substantial-commit quota. No automated submission.

## Completed first-slice checklist (review context)

The December 7 implementation follows this first-slice checklist. Review the
actual diff and results above; subsequent implementation waits for owner direction:

1. Write the design note's current-state/first-slice section with course references.
   Keep public posting behavior unchanged while extracting testable journal-driven
   delivery. Record later acceptance/outbox, audience and chunking decisions as
   open design work; do not claim the full asynchronous pipeline already exists.
2. Define a validated lightweight work reference identifying an author/requestId.
   Resolve canonical status/progress from durable storage rather than trusting
   status content or credentials in queue payloads.
3. Implement PostingDeliveryService using injected DAO/factory abstractions for
   saved-audience, stable-ID delivery in batches of at most 25 and monotonic
   checkpoints. Preserve idempotence after duplicate work or an ambiguous batch
   result. Keep it independent of SQS event shapes and SDK classes.
4. Implement PostingWorkHandler as a transport boundary that handles every record,
   validates each reference, delegates business work, and retains per-record failure
   information. Follow current SQS/Lambda guidance when adding the concrete event
   entry point; one bad record must not be silently dropped or hide another.
5. Complete focused tests for valid/invalid work, all-record processing, saved
   identity/audience, partial delivery, duplicate retries and checkpoint races.
   Use existing journal/DAO semantics and test collaborators rather than inventing
   a second persistence model. Wire the extraction only where behavior stays
   compatible; leave unimplemented infrastructure out of production composition.
6. Run the relevant tests and builds. Finish the slice with actual-date attribution
   and meaningful conventional commits, update this handoff with the next exact
   task, and open one review PR against main. Preserve and describe the existing
   build-fix ancestor. Stop for owner review; do not merge.

Routine details can be adjusted after reading the code; this slice is guidance,
not permission to replace existing nonempty work. If the first slice is already
implemented on restart, inspect its tests/review state and continue the next
unfinished slice below instead of recreating it.

## Subsequent slices and important design decisions

After each preceding PR is merged with owner direction, use a fresh topic branch
from the updated agreed base. Work toward:

- Durable acceptance and dispatch into the first queue; a follower-planning worker
  creates bounded work in the second queue; feed workers consume it. Keep queue
  operations behind interfaces and workers behind testable service boundaries.
- SAM queues, worker entry points/event sources, narrow IAM, bounded concurrency,
  retry/visibility/redrive configuration and observable recovery. Apply relevant
  AWS skills (serverless, messaging/SQS, database/DynamoDB, IAM, CloudFormation and
  SDK JS v3) and current official docs before writing service-specific code.
- A separate resumable 10k seed tool, the real presenter integration test, then
  reviewed development deployment and client-visible performance measurements.
  Update API/export, diagrams, evidence and handoff to the actual async contract.

Resolve these in implementation/design notes; do not weaken existing guarantees
merely to make a test pass:

- HTTP acknowledgement, durable story visibility and completed feed delivery
  become different states. Preserve requestId/content deduplication and recover
  from crashes between a database commit and queue publication. Accepted work
  must finish without a browser retry or a still-live user session.
- Current audience capture runs before the story transaction. Moving it to a
  delayed worker changes follow/unfollow timing; design how post-time recipients
  are preserved. A version/count check at worker time alone does not establish
  who followed at acceptance. See the project overview's feed semantics.
- The current all-recipient journal and synchronous bounds cannot simply be raised
  to 10k. Design compatible chunked progress and recovery for existing journal rows.
  Size actual feed items: replicated text/profile data can consume more than one
  write unit. A capacity setting by itself is not proof of the latency targets.
- The current presenter says `Status posted!`; the course test specifies
  `Successfully Posted!`. Reconcile that intentionally and update assertions.
  Use the presenter statusService getter's existing spy pattern where useful,
  keeping the service/API real in the integration test and observing the toast.
- Existing deployed tests assume completed synchronous delivery. Adapt them to a
  bounded async completion contract while retaining exact IDs, privacy, details,
  all-recipient coverage and duplicate-free paging. Keep latency probes separate
  from helpers whose retries could conceal a slow acknowledgement.

## Code map and preserved behavior

| Area | Files |
| --- | --- |
| Current synchronous orchestration | `tweeter-server/src/service/StatusService.ts` |
| Request/worker composition | `tweeter-server/src/handler/StatusHandler.ts`, `tweeter-server/src/handler/PostStatusLambda.ts`, `tweeter-server/src/handler/Services.ts` |
| Chunk planning/delivery | `tweeter-server/src/service/PostingPlannerService.ts`, `tweeter-server/src/service/FeedChunkDeliveryService.ts`, `tweeter-server/src/dao/PostingChunks.ts`, `tweeter-server/src/dao/aws/DynamoPostingPlanDAO.ts`, `tweeter-server/src/dao/aws/DynamoFeedChunkDAO.ts`, `tweeter-server/src/handler/FeedChunkWorkHandler.ts` |
| Queued acceptance/dispatch | `tweeter-server/src/service/PostingAcceptanceService.ts`, `tweeter-server/src/service/PostingDispatchService.ts`, `tweeter-server/src/dao/PostingAcceptanceDAO.ts`, `tweeter-server/src/dao/PostingOutboxDAO.ts`, `tweeter-server/src/dao/aws/DynamoPostingOutboxDAO.ts`, `tweeter-server/src/queue/aws/SqsPostWorkQueue.ts` |
| Abstractions and journal data | `tweeter-server/src/dao/DAOFactory.ts`, `tweeter-server/src/dao/StoryDAO.ts`, `tweeter-server/src/dao/FeedDAO.ts`, `tweeter-server/src/dao/Records.ts` |
| Concrete journal/feed/follow adapters | `tweeter-server/src/dao/aws/DynamoStoryDAO.ts`, `tweeter-server/src/dao/aws/DynamoFeedDAO.ts`, `tweeter-server/src/dao/aws/DynamoFollowDAO.ts` |
| Concrete factory/clients | `tweeter-server/src/dao/aws/AwsDAOFactory.ts` |
| Infrastructure/build/package | `tweeter-server/template.json`, `tweeter-server/build.cjs`, `scripts/prepare-deployment.py` |
| Client posting and intent retention | `tweeter-web/src/presenter/PostStatusPresenter.ts`, `tweeter-web/src/model.service/StatusService.ts`, `tweeter-web/src/model.service/PostIntentStore.ts` |
| Shared DTO contracts | `tweeter-shared/src/model/net/StatusApi.ts`, `tweeter-shared/src/model/net/Dtos.ts` |
| Regression examples | `tweeter-server/test/TimelineLifecycle.test.ts`, `tweeter-server/test/dao/PostingJournal.test.ts`, `tweeter-web/test/presenter/PostStatusPresenter.test.ts` |
| Live suites/demo | `tweeter-web/integration/DeployedApi.test.ts`, `tweeter-web/integration/HttpContract.test.ts`, `tweeter-web/integration/LiveFixture.ts`, `tweeter-web/scripts/setup-demo.ts` |

Source still has fourteen public API Lambdas and no SQS resources. Synchronous
posting is capped at 1,000 recipients, 2,000 candidates, forty capture pages,
300,000-byte intent, 10,000-byte post and a twenty-second application budget.
Story/journal creation checks the follower version/count transactionally; journals
use `!post#` keys excluded from public story queries. Feed keys are stable status IDs.
`build.cjs` discovers `*Lambda.ts` entries, but **the deployment packager currently
hardcodes exactly fourteen bundles**; update it when workers are added.

Retain real accounts/photos, hashed passwords, digest-only sessions with sliding
expiry/logout, private feeds, server-derived actors, exact pagination and DTO
privacy. GSI follower reads can lag strong edges/counts. New follows get future
posts only; unfollow retains delivered history. Preserve PR #17's story navigation,
owner-only Feed links, expired-session logout recovery and route-safe new aliases.
Client intent IDs/content currently survive reload in sessionStorage until success.
No server FakeData, dummy credentials or credentials in frontend/queue payloads.

## AWS and verification continuation

Existing device AWS authorization persists; use existing authentication and
prefer official AWS MCP tools. Before mutations verify STS account, region,
stack/resources, deployed code and capacity. Never create/copy credentials or
print tokens/passwords. Last verified November 30: account `697589240884`, region
`us-east-1`, stack `tweeter-users-dev`, API
`https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev`. No AWS state was
rechecked for this December 7 handoff. PR #17 recorded no deployment; merged source
is not proof that its server fix is live. Resource names/hashes and retained
storage details are in `docs/PERSISTENCE-VERIFICATION.md`.

Source capacity is 1 RCU/1 WCU per table/index (six of each aggregate); it is not
10k-performance evidence. Review packaged change sets against the existing stack,
preserve retention/public-access boundaries and record/restore bounded test
capacity changes. Feed WCUs must respect the specification; do not use on-demand
as a workaround. Historical Guard: 13 pass, 14 skip, five fail, not a compliance
pass. Durable CloudTrail retention was not verified.

The small demo has 28 users/27 followers and is not the required 10k fixture.
Private credentials live in mode-0600 `/tmp/tweeter-demo-<scope>.json`; use a new
scope if the file is lost. Seed only uniquely scoped users/edges, maintain both
counts and relationship versions on rerun, and preserve unrelated data. Never
reset tables, blindly overwrite shared profiles, or purge unrelated queued work.
Measure a unique status over its known 10k recipients, record client timings and
completion/capacity/item-size/worker evidence, warm/drain and repeat to avoid
mistaking burst credits for sustained performance. Restore temporary capacity.

PR #17 recorded builds plus **335 server tests / seventeen suites** and **84 web
tests / nine suites**. November 30 recorded **29 live tests / two suites**. Those
are historical results, not December 7 test runs or 4B performance evidence.
Pending browser boxes in `docs/PERSISTENCE-VERIFICATION.md` remain unrecorded;
preserve owner notes in `docs/VERIFICATION.md` without reviving merged PR gates.

From the repository root:

```sh
npm ci
npm run build --workspace tweeter-shared
npm run build --workspace tweeter-server
npm test --workspace tweeter-server
npm run build --workspace tweeter-web
npm test --workspace tweeter-web -- --runInBand
npx tsc --project tweeter-web/tsconfig.integration.json --noEmit
```

After checking the live API/version, run real suites with fresh scoped data:

```sh
TWEETER_API_URL=https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev npm run test:integration --workspace tweeter-web
```

Create ignored `tweeter-web/.env.local` from `.env.example`, set VITE_API_URL to the
verified output, and restart Vite/rebuild for UI checks. No AWS frontend credentials.
Temporary tools/caches and private `/tmp` state are not portable dependencies.

## Attribution, review and handoff maintenance

Every created/modified TypeScript file begins
`// AI-assisted: see AI-ATTRIBUTION.md`. Every commit appends an actual-date entry
listing every affected file including attribution itself, Tool: OpenAI Codex,
a concrete Task and Review: TODO. Preserve all owner reviews verbatim. Use
behavior-based conventional commits, not course/rubric step labels or padded dates.
Keep the source, tests, API contract and design explanation consistent.

Update this handoff in each PR with branch/review state, actual test/deployment
results, remaining design decisions and one concrete next task. Future agents
must be able to resume from this file without the prior chat. Regenerate source
packaging (`python3 scripts/package-source.py`, after staging new files) and any
changed diagrams/PDF at the appropriate delivery stage. Do not claim work complete
from empty files, mocked tests or an unmeasured capacity change. Stop at owner
review; never submit or self-merge.
