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
- The user's attribution review notes are committed in `cb2c50b` on the integration branch. Retain them.
- PRs #1 and #2 are closed abandoned attempts; do not resume their branches. `backup/backend-integration-before-review` preserves an earlier merged state and is not a development base. Legacy merge commits in history do not indicate missing implementation.

Current user flow: Presenter → client UserService → ServerFacade → ClientCommunicator → API Gateway → Lambda handler → server UserService → FakeData. Both client and server UserService classes exist. Follow and status client services still use their original local dummy behavior.

## Remaining work, in order

Original schedule: groups 1–2 were completed November 15, 2026; groups 3–4 are reserved for November 16; group 5 for November 17. Do not implement a later day's work early without an explicit schedule override. "Get started" resumes the next eligible task; if its date has not arrived, explain the schedule and wait. One-PR-at-a-time review takes precedence over completing multiple groups on the same date.

### Next implementation task: follow operations (group 3)

After the current handoff-documentation PR is merged and the schedule permits, create `feature/follow-api` from the latest integration branch. Implement the seven existing FollowService operations end to end: followers page, followees page, is-follower status, follower count, followee count, follow, and unfollow.

Preserve presenter-facing signatures, return tuples, user-alias omission behavior, and last-item cursor pagination. Add shared request/response contracts, facade methods, server services using FakeData, separate Lambda handlers, and documented SAM POST routes. Use tokens in JSON bodies and explicit DTO conversions; follow the established user API transport/error/CORS conventions. Remove FollowService's client FakeData calls and artificial delays. Verify appropriate tests/builds and live endpoints, update attribution and this handoff, then open the single review PR to feature/backend-integration and stop. Do not start status work while it is open.

### After follow review/merge: status operations (group 4)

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

Last verified deployment (November 15):

- AWS profile default; region us-east-1; account 697589240884.
- Active stack: `tweeter-users-dev`, previously CREATE_COMPLETE.
- API base URL: https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev
- Deployed POST routes: /user/register, /user/login, /user/logout, /user/get.
- Ignored tweeter-web/.env.local was configured with that URL. For fresh worktrees, copy .env.example and set VITE_API_URL. Vite embeds it at build time; restart Vite/rebuild after changes. Never put AWS credentials in frontend configuration.
- Extend the existing SAM stack rather than creating a stack per feature. template.json embeds Swagger 2.0 paths and explicit x-amazon-apigateway-integration proxy wiring. API events also establish Lambda invocation permissions. Use tweeter-server/README.md and samconfig.toml for build/deploy commands.
- Initial stack `tweeter-user-api-dev` rolled back because API methods lacked integrations. The failed stack record remains; its resources rolled back. Do not delete it or other resources as unsolicited cleanup. SAM created a managed artifact bucket.
- SAM/cfn-lint were installed at /tmp/tweeter-tools/venv; temporary tools may disappear. Existing temp worktree /tmp/tweeter-server-jest is on fix/server-jest-tests, already merged via #5. Inspect before reusing/removing it.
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

- Latest server suite: 20 passing tests in three Jest suites (handler, dummy service, DTOs). Latest web suite: 20 passing tests. Shared and server builds passed with the test migration; the web build passed before that test-only change. Re-run checks appropriate to subsequent changes.
- SAM lint/build and the live user-stack deployment passed. All four Lambda invocations and API Gateway test invocations returned success. A temporary runner using the actual client service/facade verified registration/login, known/missing lookup, logout, invalid requests to all four endpoints, and CORS preflight.
- Live verification does not replace the required deployed Jest integration suite, which remains outstanding.
- Browser smoke testing remains pending: previous computer-use inventory contained no available browsers. Check availability again rather than claiming it passed.
- CloudFormation Guard checks were unavailable and were not run. SAM lint is not Guard compliance. Existing web builds emitted CommonJS compatibility and large-chunk warnings; npm also reported existing dependency vulnerabilities. Avoid unrelated dependency upgrades.

Keep this handoff current in each implementation PR: record what merged, what is pending review, verification results, deployment changes, and the exact next task.
