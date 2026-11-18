# Tweeter development handoff

## Start here

The owner approved `docs/PERSISTENCE-PLAN.md` on November 18, 2026. Read it and
AI-ATTRIBUTION.md before continuing. The previous backend integration and final
verification PRs (#10 and #11) are merged into main at `93858b1`. Their old pending
review/schedule statements below are historical, not the next task.

Current integration branch: `feature/persistence-integration`, based on that main.
Create fresh topic branches from its latest remote state; all implementation PRs
target it. Keep main unchanged until the persistence work is complete and the
owner authorizes the final integration merge.

**Owner constraint:** this device has no AWS configuration. Develop AWS adapters,
SAM infrastructure, and offline tests, but defer AWS resource inspection,
deployment, and live integration checks to a configured device. Do not create or
copy credentials, or treat historical deployment evidence as current verification.
GitHub operations via `gh` are still authorized.

## Review and development rules

- One PR at a time; check GitHub before starting. Stop after opening a PR for the
  owner's review. Never merge without explicit authorization, and do not start
  the next topic branch until the current PR is merged or closed with clear direction.
- No stacked branches, force-pushes, rewritten pushed history, or fabricated dates.
- Follow the approved PR/commit plan and existing conventional commit prefixes.
  Commit messages describe project behavior, never course/milestone/specification steps.
- Every created/modified TypeScript file starts with
  `// AI-assisted: see AI-ATTRIBUTION.md`. Every commit appends dated attribution
  listing all changed/new/deleted files, Tool, Task, and `Review: TODO`. Preserve
  completed owner reviews verbatim. Never claim human review occurred.
- Use Jest and @typestrong/ts-mockito. Mock isolated collaborators; use real objects
  for behavior/serialization. No additional test runner.
- Update this handoff in each PR with actual evidence and the next eligible task.
- Do not submit to Canvas or spawn subagents unless requested.

## Current persistence task

PR 1 is prepared on `feature/storage-foundation` targeting
`feature/persistence-integration`. Its GitHub review PR is the review gate;
look it up with `gh pr list --head feature/storage-foundation`. Stop for the
owner's review once it is open. Do not start the accounts/session PR or merge
anything without the required owner direction.

Implemented: six database-agnostic DAO interfaces, server-only records and abstract
factory; DynamoDB account/session/relationship/story/feed adapters; validated opaque
cursors and bounded feed-batch retries; S3 profile images and cleanup; concrete AWS
factory; five SAM tables, an inverse relationship index, image bucket, TTL,
environment variables, and per-feature IAM. Existing services/handlers remain
unchanged and still use FakeData. See `docs/PERSISTENCE-STORAGE.md` for design,
limitations, local commands and the live verification checklist.

November 18 local evidence: 148 server tests in 11 suites (38 new storage tests),
67 web tests in eight suites, and all shared/server/web builds pass. The factory
also bundles independently for Node 22 and imports without configuration.
cfn-lint 1.60.1 has zero findings. SAM CLI 1.173.0 validates and builds all fourteen
functions locally; optional home-directory metadata writes emit nonfatal read-only
warnings. No AWS inspection, credentials setup, deployment, or live tests occurred.
The larger template needs the packaged/S3 deployment path on the configured device.

Temporary tools: `/tmp/tweeter-storage-lint`, `/tmp/tweeter-storage-sam`; local SAM
artifacts: `/tmp/tweeter-storage-sam-build`. These are not repository dependencies.
Live DynamoDB/IAM/S3/CloudFormation and actual-client integration remain deferred
under the owner's explicit device constraint. Do not count historical checks below
as verification of the new persistence code.

After this review PR is merged with owner authorization, fetch the updated
integration branch and begin PR 2 on a fresh `feature/accounts-and-sessions`
branch. Follow the approved schedule and plan; do not wire production services
into the storage layer before that reviewed task.

## Completed and merged

All of these PRs target feature/backend-integration and are merged:

- [#3: API foundation](https://github.com/BYU-Seamus/tweeter/pull/3): server workspace/build tooling, shared DTOs and user API contracts, client communicator/facade foundation, SAM API configuration.
- [#4: User API](https://github.com/BYU-Seamus/tweeter/pull/4): registration, login, logout, and user lookup through API Gateway and four Lambdas.
- [#5: Server Jest migration](https://github.com/BYU-Seamus/tweeter/pull/5): replaces CommonJS node:test tests with TypeScript Jest and ts-mockito suites. No need to repeat this migration.
- [#6: Development handoff](https://github.com/BYU-Seamus/tweeter/pull/6): records the schedule, review workflow, resources, and restart procedure.
- [#7: Follow API](https://github.com/BYU-Seamus/tweeter/pull/7): all seven follow operations use separate Lambda/API routes, with DTO contracts, client forwarding and verification.
- [#8: Profile response association](https://github.com/BYU-Seamus/tweeter/pull/8): ignores obsolete profile/follow responses, errors and loading cleanup, with controlled-promise regressions.
- [#9: Status API](https://github.com/BYU-Seamus/tweeter/pull/9): completes all fourteen API features, including feed/story cursor pages and nonpersistent posting.
- The user's attribution review notes are committed in `cb2c50b` on the integration branch. Retain them.
- PRs #1 and #2 are closed abandoned attempts; do not resume their branches. `backup/backend-integration-before-review` preserves an earlier merged state and is not a development base. Legacy merge commits in history do not indicate missing implementation.

Current flow for all fourteen features: Presenter → client service → ServerFacade → ClientCommunicator → API Gateway → separate Lambda → server service → FakeData (or a nonpersistent post/logout acknowledgement). User, follow and status services exist on both sides. No client source uses FakeData or artificial service delays. User/follow APIs and the F1 fix are merged. Status implementation is merged via PR #9. Final verification/documentation is pending review on `feature/final-verification`; finish that review before the final integration PR.

## Remaining work, in order

Original schedule: groups 1–2 were completed November 15, 2026; groups 3–4 are reserved for November 16; group 5 for November 17. Do not implement a later day's work early without an explicit schedule override. "Get started" resumes the next eligible task; if its date has not arrived, explain the schedule and wait. One-PR-at-a-time review takes precedence over completing multiple groups on the same date. **Explicit override:** on November 16 the user authorized starting group 5 now and plans additional test verification on November 17. Record that future work only after it actually happens; do not backdate commits or claim the third work day is already complete.

### Completed fix: prevent stale profile responses (F1)

Merged via PR #8. The user's completed attribution review is retained verbatim.

UserInfoPresenter now associates profile reads and follow/unfollow operations
with a profile generation, ignores obsolete results/errors, and prevents stale
action cleanup from clearing a newer profile's loading state. UserInfoComponent
invalidates pending work when its effect is cleaned up, including unmount and
session changes. The focused Jest/ts-mockito suite uses controlled promises to
cover Amy/Bob responses arriving out of order, returning to the same profile,
late follow/unfollow success/failure, loading cleanup, current errors, and effect
invalidation. All **56 web tests in seven suites** and the web production build
pass. Existing build warnings remain. This browser-source fix changes no AWS
resources; the follow deployment below is unchanged.

### Completed implementation: follow operations (group 3)

Merged via PR #7. The user's completed attribution reviews are retained verbatim.

All seven FollowService operations now use the full client/server architecture:
followers and followees pages, follower status, both counts, follow and unfollow.
Presenter-facing signatures, tuples, alias omission and last-user cursor behavior
are preserved. The client follow service has no FakeData calls or delays. Shared
DTO contracts, server FakeData service, seven thin Lambda entry points, request
validation, Swagger schemas and SAM routes are included. User and follow handlers
share the JSON/400/500/CORS wrapper; existing user regression tests pass.

The existing `tweeter-users-dev` stack was updated in place on November 16 and is
`UPDATE_COMPLETE`; the base URL is unchanged. That deployment added seven follow
endpoints to the four user endpoints; the status update below brings the total to fourteen. Follow status/counts remain random dummy data;
follow/unfollow do not persist relationships. See the verification section below.

### Completed implementation: status operations (group 4)

Merged via PR #9. The user's completed attribution reviews are retained verbatim.

Feed and story pages now use last-status DTO cursors through the full network
architecture. Posting sends an explicit status DTO and waits for the server's
acknowledgement. Presenter-facing service signatures, tuples and cursor fallback
behavior are unchanged. Both dummy lists remain unfiltered by alias, and posts
are acknowledged without persistence, matching their previous dummy behavior.
The client reconstructs nested Status/User domain objects and generated segments.

Three separate Lambdas and documented SAM routes extend the existing stack:
`/status/feed`, `/status/story`, `/status/post`. There are fourteen feature Lambdas
and POST routes in total. See deployment and verification details below.

### Current review task: final verification and documents (group 5)

Prepared on `feature/final-verification` from integration commit `65d0a7e`, with
an explicit November 16 schedule override. Its single review PR targets
`feature/backend-integration`. Check GitHub for its current state; address review
feedback or report that it is waiting for review. Do not start another PR while
it is open, and do not merge it yourself.

- Required deployed Jest checks and all-feature validation now pass: **29 live
  tests in two suites**, separate from 110 server and 67 web local tests. The
  integration command and actual results are in `docs/VERIFICATION.md`.
- API documentation version `2026-11-16-final-api` is published to `dev`; the
  Swagger export with API Gateway extensions is `docs/api/tweeter-swagger.json`.
- The visually verified sequence PDF is `output/pdf/post-status-sequence.pdf`;
  editable PlantUML and regeneration instructions are in `docs/diagrams/`.
- The source-only archive is `output/submission/tweeter-source.zip`, with a
  SHA-256 manifest. It is a rebuildable local output, excluded from Git; run
  `python3 scripts/package-source.py` to regenerate after source/review changes.
- **Pending owner work on November 17:** rerun verification and record real
  results/date in `docs/VERIFICATION.md`. Browser smoke testing could not run
  because no browser is connected; that document contains the manual checklist.
  Do not mark these pending items completed without evidence.

After this PR is reviewed/merged and the owner's remaining verification is
recorded, open the final PR from `feature/backend-integration` to `main` and stop.
Do not merge it or submit anything to Canvas.

## Specification and intended techniques

Read the current course resources before implementing the next group:

- [Full implementation specification](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-3/milestone-3.md)
- [Documentation deliverables](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-3/milestone-3-docs.md)
- [Resource automation and SAM guidance](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-3/automating-aws-resource-management.md)
- [API design suggestions](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-3/api-design-suggestions.md)
- [FAQ](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-3/milestone-3-faq.md)
- [AI attribution paper](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/ai-programming/Best_Practices_for_Programming_with_AI_Agents-Getting_Started_with_Task_Delegation.pdf)

Architecture: client services call ServerFacade, which calls ClientCommunicator; API Gateway invokes one Lambda per feature; handlers delegate to server services using FakeData. Keep dummy credentials and nonpersistent behavior for this phase. No database, real session persistence, or image storage is required. Use POST requests with tokens in JSON bodies. Validate requests and preserve 200/400/500 error handling and CORS on success, errors, and preflight.

## Deployment and tooling

Last verified deployment (November 16, America/Denver; November 17 UTC):

- AWS profile default; region us-east-1; account 697589240884.
- Active stack: `tweeter-users-dev`, verified UPDATE_COMPLETE after the status API update; the API URL is unchanged.
- API base URL: https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev
- POST routes: /user/register, /user/login, /user/logout, /user/get; /follow/followers, /follow/followees, /follow/is-follower, /follow/follower-count, /follow/followee-count, /follow/follow, /follow/unfollow; /status/feed, /status/story, /status/post.
- Ignored tweeter-web/.env.local was configured with that URL. For fresh worktrees, copy .env.example and set VITE_API_URL. Vite embeds it at build time; restart Vite/rebuild after changes. Never put AWS credentials in frontend configuration.
- Extend the existing SAM stack rather than creating a stack per feature. template.json embeds Swagger 2.0 paths and explicit x-amazon-apigateway-integration proxy wiring. API events also establish Lambda invocation permissions. Use tweeter-server/README.md and samconfig.toml for build/deploy commands.
- Initial stack `tweeter-user-api-dev` rolled back because API methods lacked integrations. The failed stack record remains; its resources rolled back. Do not delete it or other resources as unsolicited cleanup. SAM created a managed artifact bucket.
- Temporary tools were restored with user approval: SAM CLI 1.172.1 in `/tmp/tweeter-tools/venv`, cfn-lint 1.60.1 in `/tmp/tweeter-tools/lint-venv`, cfn-guard 3.2.2 and AWS managed rules under `/tmp/tweeter-tools`. SAM has a separate environment because it pins an older cfn-lint dependency. Temporary tools may disappear. No other worktrees were registered at session start; inspect actual state before reuse or cleanup.
- Prefer AWS MCP for AWS API inspection. Shell commands in this environment may require escalation because sandbox initialization previously failed; use normal tool permission handling.

## Verification baseline and commands

From the repository root after installing dependencies:

```sh
npm run build --workspace tweeter-shared
npm run build --workspace tweeter-server
npm test --workspace tweeter-server
npm run build --workspace tweeter-web
npm test --workspace tweeter-web -- --runInBand
```

- Latest server suite: **110 passing tests in seven Jest suites**. Latest web suite: **67 passing tests in eight suites**, including F1 and status API regression suites. Shared, server and web production builds pass. Follow coverage includes mocked handler/service delegation, DTO/HTTP round trips, validation and masked errors, real pagination with serialized cursors, alias omission, and tuple ordering.
- cfn-lint 1.60.1: zero errors, warnings or info findings. SAM 1.172.1 build passed for all fourteen functions. The SAM source template is 42,179 bytes. CloudFormation change-set creation succeeded; `DescribeEvents` returned success and no validation errors. Deployment finished UPDATE_COMPLETE.
- Managed Guard checks now run: untransformed SAM skips all 32 selected Lambda/API Gateway/IAM rules. Against the processed template, **13 pass, 15 skip, four fail**: reserved concurrency, DLQs, VPC attachment (all fourteen functions), and API stage access logging. These match the existing development configuration. The Lambdas are invoked synchronously and need no private network for FakeData. No Guard compliance pass is claimed. See tweeter-server/README.md for details. CloudTrail has no configured trail; durable audit retention is unavailable.
- All seven follow Lambda invocations and API Gateway test invocations returned HTTP 200 with successful response bodies and CORS headers. Public-stage verification initially returned 403 Missing Authentication Token just after deployment; the deployed stage snapshot contained all eleven routes. Later public requests succeeded without further infrastructure changes. Always verify public URLs after stack completion rather than relying solely on API Gateway test invocations.
- A temporary bundled runner using the actual client FollowService/UserService, ServerFacade and ClientCommunicator passed live checks for all seven follow operations, both complete page chains (21 expected aliases across five pages each plus empty terminal pages), domain reconstruction, selected-alias omission, valid dummy counts/boolean status, malformed JSON and missing-token 400s on every follow endpoint, invalid page size, CORS success/error responses and OPTIONS on all seven routes. Existing registration/login, known/missing lookup and logout also passed. Runner: `/tmp/tweeter-follow-live.cjs` and its bundled output; these are temporary smoke checks, not submission artifacts.
- The status update finished UPDATE_COMPLETE on November 16 (America/Denver; November 17 UTC). All three status Lambda invocations and API Gateway test invocations returned HTTP 200, successful bodies and CORS. The public stage briefly returned 403 just after deployment; its snapshot contained all fourteen routes and later requests passed without further infrastructure changes.
- A temporary runner using the actual client StatusService, ServerFacade and ClientCommunicator verified feed and story pages against all **44 expected statuses across seven pages each**, empty terminal pages, zero timestamps, nested User/Status reconstruction, formatted dates and generated segments. Posting preserved its void result and left dummy pages unchanged. All three status routes passed malformed JSON/missing-token validation, success/error CORS and preflight; blank posts were rejected. The existing user/follow live runner was rebuilt and passed again after the status update. Runners: `/tmp/tweeter-status-live.cjs`, `/tmp/tweeter-follow-live.cjs` and their bundles; these do not replace the scheduled deployed Jest suite.
- Browser smoke testing remains pending: the November 16 computer-use inventory again returned no available browsers. Existing web builds still emit CommonJS compatibility and large-chunk warnings; avoid unrelated dependency upgrades.
- Deployed Jest verification is now implemented and passes 29 tests in two suites, including the required facade registration/followers/counts and client StatusService story retrieval. Repeat it with `TWEETER_API_URL=https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev npm run test:integration --workspace tweeter-web`. The owner's November 17 verification remains pending; see `docs/VERIFICATION.md`.

Keep this handoff current in each implementation PR: record what merged, what is pending review, verification results, deployment changes, and the exact next task.
