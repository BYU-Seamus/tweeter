# Tweeter development handoff — milestone 4B

Updated December 10, 2026 (America/Denver).

## Start here: active rollout PR

PR #23 is merged as `24b7ad5`. Current work is on
`feature/async-rollout-verification`, based on that main; no review PR is open yet.
The owner requested completing this next rollout/measurement PR. Keep commits
small and stop for owner review after opening it; never self-merge or submit.

Read [docs/ASYNC-VERIFICATION.md](docs/ASYNC-VERIFICATION.md) first for fresh rollout
state and evidence. The corrected cutover and async enablement are complete, all
25 retained populated authors / 77 memberships were migrated with unchanged counts/
versions, and graph writers resumed their prior unreserved state at 21:06:16 UTC.
All thirty deployed tests pass against the enabled async runtime. The real 10k
fixture is partially seeded under scope `async-20261210`; private state is in
`/tmp/tweeter-load-async-20261210.json`. Continue bounded batches without resetting
accounts. Temporary table/index capacity is 100 RCU/100 WCU and login/register
memory is 2048 MiB; restore original capacity one and authentication memory 256
after testing/drain. Cold acknowledgement at 256 MiB took 1430ms; source tuning
to PostStatusFunction 1024 MiB is deployed: cold loaded-feed acknowledgement 937ms,
warm 260ms; new-connection cold samples still exceeded one second. Controlled
after-logout sweep recovery passed and both triggers are restored. Check actual
stack/configuration before resuming. Browser surfaces are unavailable. Historical
paragraphs below retain pre-rollout evidence and will be reconciled at completion.

Read [docs/ASYNC-RUNTIME.md](docs/ASYNC-RUNTIME.md) for the authoritative current
protocol, guarded migration, rollout sequence and verification findings. It
supersedes the earlier mandatory snapshot-cache/rebuild proposal. The current
source has fourteen API Lambdas plus four stream/queue/recovery Lambdas, two work
queues, retained DLQs, failure alarms and complete composition/packaging.

With AsyncPostingEnabled=true, acceptance authorizes once and atomically saves
story, constant-size history-version/count journal and outbox. It does not query
followers. Follow mutations atomically update edge/counters/version plus retained
half-open membership intervals. Planning reads the accepted version in bounded,
deterministic pages; independent chunks are persisted before publication and feed
workers checkpoint stable-key batches. Stream dispatch and a scheduled sweep
recover outbox publication without a browser retry or live user session. Existing
inline journals preserve their original recovery semantics.

**No runtime deployment or data migration has happened.** The template defaults
AsyncPostingEnabled=false for initial cutover. Before enabling it, pause graph/
registration writes during the first writer update, drain old invocations and
backfill every retained populated author with the explicit-author migration tool.
This prevents old edge-deleting writers from leaving incomplete history. New
accounts after cutover are immediately ready. Do not bypass readiness or silently
accept incomplete audiences. The wrapper checks expected STS account, selected
stack table IDs and table account/region before any writes. No table reset/scan or
credential copying is part of the tool.

December 10 validation: **553 server tests / 31 suites**, **94 web tests / ten
suites**, **17 offline fixture tests / three suites**, **30 real deployed tests /
three suites** pass, including login -> actual PostStatusPresenter -> success
notification -> exact story details. All shared/server/web builds and integration/
script typechecking pass. Existing npm/Node compatibility and web chunk warnings
remain. The live suite ran against the **old synchronous deployment**, not the new
async workers. No live 10k fixture or latency result is claimed. December 9 SAM
lint and eighteen-function build passed;
the packager now checks the template's actual handler set instead of fourteen.
Real HTTP/stream/queue handlers and services cover enabled acceptance and 10k
fanout through mocked durable-state/queue boundaries. There is no real 10k fixture,
live latency result, deployment validation or compliance-pass claim yet.

Approved temporary Guard check: guardpycfn 0.1.0, official registry revision
7f7340c26ae5d5e8874651dbffeb12e0e9f505b6, 42 scoped managed rule files on fresh
baseline/current offline transforms. Baseline 14 pass / 6 fail / 22 skip; current
18 pass / 10 fail / 14 skip. The runbook explains existing failures and new
SSE-SQS/default-log-encryption, no-notification-action and required ListStreams
exceptions. IAM Policy Autopilot 0.4.0 analyzed the runtime SDK call sites; broad
unused KMS/replication/retention suggestions were not applied. Tools/results under
/tmp are disposable, not project dependencies. Source packaging is regenerated.

December 10 read-only AWS MCP checks verified account 697589240884, us-east-1, the
UPDATE_COMPLETE existing stack with 52 resources, fourteen deployed functions and
the expected API URL. Functions still have December 2 code hash
`i/aqCI1Ag8l45DBgjbJ01qq8dvfK5uTlzf1ksswRzLU=` and no async flag. Scoped live test
accounts/posts/relationships were created through the public API; no deployment,
migration, policy, capacity or quota change occurred. The account's December 9 total Lambda concurrency
is **10**, so source makes no reserved allocations; SQS mappings cap workers at
two each and stream parallelization is one. Recheck throttling and capacity during
live tests. Default table capacity remains one; feed test capacity must stay
provisioned and <=100 WCUs.

## Next exact task after owner-directed review/merge

After this fixture/testing PR is owner-reviewed and merged, start a fresh branch
from updated main for the **reviewed development rollout and measured verification
PR**. Follow docs/ASYNC-RUNTIME.md: inspect the packaged change set, quiesce old
graph writers, deploy with async disabled, drain old invocations, backfill retained
populated audiences, verify history and enable async acceptance in that order.
Then run `npm run fixture:setup` with the verified history-writer prerequisite per
[docs/LOAD-FIXTURE.md](docs/LOAD-FIXTURE.md). The fixture creates accounts/edges
through public transactions, preserving counts/version/history; its readiness
environment variable records operator verification and cannot prove deployment.
Keep private state to resume, use bounded run limits/pacing, and verify actual
history/readiness/counts on AWS. Do not run the 10k seed against the old writers.

Complete functional/browser checks, warm/drained sustained measurements/tuning
and final passoff evidence.
Measure <1-second author acknowledgement/feed pages and complete 10k delivery in
120 seconds at <=100 feed WCUs; inspect item sizes, quota/throttling and worker/
queue evidence, then restore bounded temporary capacity. Refresh deployed Swagger,
sequence PDF and source packaging with actual evidence there. No self-merge or
submission. A fourth PR remains a contingency for observed failures/review size.

The `milestone-4a` tag remains at `77945e5`, main before PR #19. Preserve all
owner commits and attribution reviews verbatim.

## Establish the current working state; preserve existing work

- Repository: https://github.com/BYU-Seamus/tweeter. PRs #16–#22 are merged.
  Before creating another PR, fetch origin, inspect actual branch/review state,
  and address reviews on the current branch's PR. Default PR base is `main`.
- Run `git status --short --branch` and inspect applicable AGENTS.md. Preserve
  owner work, attribution reviews and this handoff. Never reset/clean the checkout,
  force-push, rewrite pushed history, push directly to main or self-merge.
- The six original empty scaffolds are implemented since PR #19. Do not recreate
  or overwrite them. The runtime source and fixture/testing slice are implemented;
  inspect actual tests before changing behavior.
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

## Remaining passoff slices and constraints

Runtime source merged in PR #22; do not recreate the acceptance,
queues/workers or an additional snapshot platform. Current details and rollout
requirements are in docs/ASYNC-RUNTIME.md. This review slice implements the
fixture/testing source; only the final rollout/measurement PR remains planned
after owner-directed merge. The following bullets retain the completion criteria;
do not reimplement completed source or confuse it with live evidence.

- Seed about 10,000 uniquely scoped users and one author with 10,000 followers,
  coherent membership history/counts/version/readiness and resumable private state.
  Keep account credentials outside Git/frontend/queue payloads. Preserve unrelated
  data and reconcile reruns instead of overwriting shared profiles or resetting
  tables. New test accounts after history-writer cutover need no legacy backfill.
  Source is in tweeter-web/scripts/load-fixture and setup-load-fixture.ts, invoked
  by `npm run fixture:setup`. Private state, exact full-page graph verification,
  interrupted writes/checkpoints and full synthetic 10k reruns have offline tests.
- The required Jest/ts-mockito test must log in, call the actual deployed API through
  PostStatusPresenter, observe Successfully Posted!, fetch the story and verify all
  stored details. Update the existing Status posted! message intentionally. Keep
  exact IDs, privacy and all-recipient coverage while adapting live tests from
  synchronous delivery to bounded async completion. The integration test now
  exists at tweeter-web/integration/PostStatusPresenter.test.ts; only its view is
  mocked, and all 30 deployed tests passed December 10 against the old runtime.
- The final deployment must verify identity/resources/capacity/quota, inspect the
  packaged change set, quiesce old relationship writers, migrate retained audiences
  and enable async acceptance in that order. Record actual IAM/worker/recovery,
  browser and API behavior. No source merge is a deployment or latency result.
- Measure acknowledgement separately from helpers whose retries could conceal slow
  requests. Use a unique post and known 10k recipients, measure item sizes and
  sustained capacity, warm/drain/repeat to rule out burst credits, and restore
  temporary capacity only after work drains. Feed capacity stays provisioned and
  <=100 WCUs. Account concurrency is currently 10; investigate measured throttles
  before requesting a quota change or redesigning working components.
- Retained synchronous posting.delivered remains a whole-audience prefix; queued
  completion uses chunk checkpoints. History planning completion means published
  work, not delivered feeds. Preserve IDs/content deduplication, safe errors and
  recovery across lost acknowledgements. Retain closed intervals needed by posts.

## Code map and preserved behavior

| Area | Files |
| --- | --- |
| HTTP reads and retained synchronous path | `tweeter-server/src/service/StatusService.ts` |
| Request/worker composition | `tweeter-server/src/handler/StatusHandler.ts`, `tweeter-server/src/handler/PostStatusLambda.ts`, `tweeter-server/src/handler/Services.ts` |
| History acceptance/planning | `tweeter-server/src/service/AsyncPostService.ts`, `tweeter-server/src/service/HistoryPostingPlannerService.ts`, `tweeter-server/src/dao/aws/DynamoAsyncPostingDAO.ts`, `tweeter-server/src/dao/aws/DynamoAudienceHistoryDAO.ts` |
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
| Presenter live test / async assertions | `tweeter-web/integration/PostStatusPresenter.test.ts`, `tweeter-web/integration/AsyncState.ts` |
| Resumable 10k fixture | `scripts/setup-load-fixture.cjs`, `tweeter-web/scripts/setup-load-fixture.ts`, `tweeter-web/scripts/load-fixture/FixtureState.ts`, `tweeter-web/scripts/load-fixture/SeedFixture.ts`, `docs/LOAD-FIXTURE.md` |

Source has fourteen public API Lambdas and four worker/recovery Lambdas with two SQS work queues. Synchronous
posting is capped at 1,000 recipients, 2,000 candidates, forty capture pages,
300,000-byte intent, 10,000-byte post and a twenty-second application budget.
Story/journal creation checks the follower version/count transactionally; journals
use `!post#` keys excluded from public story queries. Feed keys are stable status IDs.
`build.cjs` discovers `*Lambda.ts` entries; the deployment packager now verifies
all eighteen template-declared handlers dynamically. History acceptance is gated
by AsyncPostingEnabled; synchronous limits below describe the retained path.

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
`https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev`. December 9 read-only MCP checks verified account/region, the existing stack with
52 resources/fourteen deployed functions and concurrency quota 10. No async
runtime was deployed; see docs/ASYNC-RUNTIME.md for the exact check scope. PR #17 recorded no deployment; merged source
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
npm run test:fixtures --workspace tweeter-web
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
