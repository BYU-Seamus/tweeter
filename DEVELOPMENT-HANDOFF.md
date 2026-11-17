# Tweeter development handoff

## Start here

When the user says "Read DEVELOPMENT-HANDOFF.md and get started", read this file and AI-ATTRIBUTION.md, inspect git status, fetch origin, and check GitHub PR state. Resume only the next eligible task below. Preserve all user edits and completed attribution reviews. Do not redo completed work.

Use the latest `origin/feature/backend-integration` as the base for new work. The original workspace is `/home/moose/repo/schoolwork/cs340/tweeter`. Check actual branch/worktree state rather than assuming the checkout is the integration branch.

## Review and development rules

- **One PR at a time.** If a PR targeting feature/backend-integration is open, finish its requested revisions or report that it is waiting for review. Do not start the next feature branch or open another PR until the current PR is merged or closed and the user's direction is clear.
- For each task, create a fresh feature/ or fix/ branch from the updated integration branch, make meaningful incremental commits, push it, and open a PR targeting `feature/backend-integration`. Stop for the user's review after opening the PR. **Do not merge PRs or feature branches yourself unless explicitly instructed.**
- Do not create dependent/stacked feature branches. Once a PR is merged, fetch and create the next branch from the updated integration branch. Do not carry old feature branches forward.
- Questions are requests for explanation, not permission to edit files, update branches, rebase, or create commits. Explain first; act only when requested. Do not rewrite pushed history or force-push without explicit authorization.
- Follow existing commit conventions (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`). Describe project behavior, not course milestones or specification steps. Commit often, with actual dates; do not manufacture a multi-day history or pad the commit count. The overall specification requests at least 20 substantial commits across 3–5 days.
- Every TypeScript file created or modified must start with `// AI-assisted: see AI-ATTRIBUTION.md`. Append accurate, dated task entries to AI-ATTRIBUTION.md as you commit, listing every changed/new/deleted file, Tool, Task, and `Review: TODO`. Preserve the user's completed Review entries verbatim; do not claim human review occurred.
- Use **Jest and @typestrong/ts-mockito**, as established in the web and server suites. Use mocks for isolated collaborator checks and real objects for behavior/serialization checks. Do not introduce another test runner.
- Keep main unchanged until the user reviews the eventual final integration PR. Do not submit anything to Canvas. Do not spawn subagents unless requested.

## Completed and merged

All of these PRs target feature/backend-integration and are merged:

- [#3: API foundation](https://github.com/BYU-Seamus/tweeter/pull/3): server workspace/build tooling, shared DTOs and user API contracts, client communicator/facade foundation, SAM API configuration.
- [#4: User API](https://github.com/BYU-Seamus/tweeter/pull/4): registration, login, logout, and user lookup through API Gateway and four Lambdas.
- [#5: Server Jest migration](https://github.com/BYU-Seamus/tweeter/pull/5): replaces CommonJS node:test tests with TypeScript Jest and ts-mockito suites. No need to repeat this migration.
- [#6: Development handoff](https://github.com/BYU-Seamus/tweeter/pull/6): records the schedule, review workflow, resources, and restart procedure.
- [#7: Follow API](https://github.com/BYU-Seamus/tweeter/pull/7): all seven follow operations use separate Lambda/API routes, with DTO contracts, client forwarding and verification.
- The user's attribution review notes are committed in `cb2c50b` on the integration branch. Retain them.
- PRs #1 and #2 are closed abandoned attempts; do not resume their branches. `backup/backend-integration-before-review` preserves an earlier merged state and is not a development base. Legacy merge commits in history do not indicate missing implementation.

Current user and follow flow: Presenter → client service → ServerFacade → ClientCommunicator → API Gateway → separate Lambda → server service → FakeData. Both client and server UserService and FollowService classes exist. Client StatusService still uses local dummy behavior. The follow API is merged via PR #7. The F1 profile-response association fix is pending review on `fix/profile-response-races`; finish that review before starting status work.

## Remaining work, in order

Original schedule: groups 1–2 were completed November 15, 2026; groups 3–4 are reserved for November 16; group 5 for November 17. Do not implement a later day's work early without an explicit schedule override. "Get started" resumes the next eligible task; if its date has not arrived, explain the schedule and wait. One-PR-at-a-time review takes precedence over completing multiple groups on the same date.

### Current review task: prevent stale profile responses (F1)

Implemented on `fix/profile-response-races` from integration commit `f0023fb`,
after PR #7 merged. Its review PR targets `feature/backend-integration`. Check
GitHub for its state; finish requested revisions or report that it is waiting for
review. Do not start status work while this fix PR is open.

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
`UPDATE_COMPLETE`; the base URL is unchanged. Eleven feature endpoints are now
deployed (four user, seven follow). Follow status/counts remain random dummy data;
follow/unfollow do not persist relationships. See the verification section below.

### After profile-response fix review/merge: status operations (group 4)

Create a fresh `feature/status-api` branch from updated integration. Implement feed pages, story pages, and posting through the same full architecture, preserving service signatures and cursor behavior. Remove StatusService's local FakeData calls and artificial delays. There should then be 14 separate feature Lambdas/endpoints and no direct client FakeData usage. Verify, document, open one review PR to integration, and stop.

### After status review/merge: final verification and documents (group 5)

Use a fresh branch for the required deployed Jest integration tests: ServerFacade registration, followers, follower/followee counts, and successful story retrieval through client StatusService. Assert correct results, not merely a returned value. Complete all-feature and browser verification; publish API method documentation and export Swagger with API Gateway extensions. Produce a source-only submission ZIP and a PDF UML sequence diagram plus editable source. The diagram starts at the PostStatus component's submitPost(), includes asynchronous client/server calls and API Gateway, and ends with the listener's displayInfoMessage(). Use the PDF skill and visually verify the PDF.

Open one review PR to integration for this group and stop. Only after all feature/review PRs are merged, open the final PR from feature/backend-integration to main. Do not merge it.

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

Last verified deployment (November 16):

- AWS profile default; region us-east-1; account 697589240884.
- Active stack: `tweeter-users-dev`, verified UPDATE_COMPLETE after the follow API update.
- API base URL: https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev
- Deployed POST routes: /user/register, /user/login, /user/logout, /user/get; /follow/followers, /follow/followees, /follow/is-follower, /follow/follower-count, /follow/followee-count, /follow/follow, /follow/unfollow.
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

- Latest server suite: **72 passing tests in five Jest suites**. Latest web suite: **56 passing tests in seven suites**, including the F1 presenter regression suite. Shared, server and web production builds pass. Follow coverage includes mocked handler/service delegation, DTO/HTTP round trips, validation and masked errors, real pagination with serialized cursors, alias omission, and tuple ordering.
- cfn-lint 1.60.1: zero errors, warnings or info findings. SAM 1.172.1 build passed for all eleven functions. CloudFormation change-set creation succeeded; `DescribeEvents` returned success and no validation errors. Deployment finished UPDATE_COMPLETE.
- Managed Guard checks now run: untransformed SAM skips all 32 selected Lambda/API Gateway/IAM rules. Against the processed template, **13 pass, 15 skip, four fail**: reserved concurrency, DLQs, VPC attachment (all eleven functions), and API stage access logging. These match the existing development configuration. The Lambdas are invoked synchronously and need no private network for FakeData. No Guard compliance pass is claimed. See tweeter-server/README.md for details. CloudTrail has no configured trail; durable audit retention is unavailable.
- All seven follow Lambda invocations and API Gateway test invocations returned HTTP 200 with successful response bodies and CORS headers. Public-stage verification initially returned 403 Missing Authentication Token just after deployment; the deployed stage snapshot contained all eleven routes. Later public requests succeeded without further infrastructure changes. Always verify public URLs after stack completion rather than relying solely on API Gateway test invocations.
- A temporary bundled runner using the actual client FollowService/UserService, ServerFacade and ClientCommunicator passed live checks for all seven follow operations, both complete page chains (21 expected aliases across five pages each plus empty terminal pages), domain reconstruction, selected-alias omission, valid dummy counts/boolean status, malformed JSON and missing-token 400s on every follow endpoint, invalid page size, CORS success/error responses and OPTIONS on all seven routes. Existing registration/login, known/missing lookup and logout also passed. Runner: `/tmp/tweeter-follow-live.cjs` and its bundled output; these are temporary smoke checks, not submission artifacts.
- Browser smoke testing remains pending: the November 16 computer-use inventory again returned no available browsers. Existing web builds still emit CommonJS compatibility and large-chunk warnings; avoid unrelated dependency upgrades.
- The deployed Jest integration suite is still reserved for group 5 (November 17). Temporary smoke runners and local mock tests do not replace it.

Keep this handoff current in each implementation PR: record what merged, what is pending review, verification results, deployment changes, and the exact next task.
