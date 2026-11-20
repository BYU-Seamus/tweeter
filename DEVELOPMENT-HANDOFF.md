# Tweeter development handoff

Updated November 20, 2026 (America/Denver). Read `docs/PERSISTENCE-PLAN.md`,
`docs/PERSISTENCE-STORAGE.md`, `docs/ACCOUNTS-AND-SESSIONS.md`,
`docs/PERSISTENT-FOLLOWS.md`, `docs/PERSISTENT-TIMELINES.md`, and
`AI-ATTRIBUTION.md` before continuing. The persistence plan is owner-approved.

## Repository and review state

- Repository: https://github.com/BYU-Seamus/tweeter
- `origin/main`: `93858b1`, containing prior integration PR #11. Local `main`
  points to `e345f73` and differs from origin; this work did not move either ref.
  Preserve the local branch and do not reset/push it as part of persistence work.
- Persistence integration branch: `feature/persistence-integration`, currently
  `c933216` after PR #14 merged. GitHub confirmed PR #14 MERGED on this restart
  (merge timestamp November 20 UTC); there were no open PRs before this work.
  Completed owner attribution reviews remain preserved verbatim.
- Current topic branch: `feature/persistent-timelines`, freshly created from that
  updated integration branch, implementing persistence PR 4.
- Persistent timeline implementation is ready for owner review. Find its PR with
  `gh pr list --head feature/persistent-timelines --state open`; it targets
  `feature/persistence-integration`. Stop for that review. Do not merge it or
  start PR 5 without owner direction after merge/closure.
- Read-only AWS identity/stack checks succeeded; no deployment or item writes
  occurred. No main changes or Canvas submission. PRs #3–#10 and #11 belong to
  the completed previous integration.
  PRs #1/#2 were abandoned. Do not resume those workflows.

## Restart procedure

1. Inspect `git status --short --branch`; preserve local changes and read any
   applicable AGENTS.md. Do not reset, clean, or overwrite work.
2. Fetch origin and inspect open PRs with `gh`. Read the persistent timelines PR's
   actual reviews/comments. If it remains open, address requested revisions
   only, then stop for owner review. Do not treat a new session as permission to
   merge or start PR 5.
3. Restore dependencies with `npm ci`, build shared code, then run relevant
   checks. Temporary tooling under `/tmp` is disposable and not transferred
   between machines. Do not repeat checks merely to pad work.
4. Once the persistent timelines PR is merged with owner authorization and next-task
   direction is clear, fetch the updated integration branch and create a fresh
   `feature/persistence-verification` branch from it. Never stack topic branches.

## Implemented and remaining

PR #12 delivered database-agnostic DAO contracts and Abstract Factory, DynamoDB
adapters, S3 image validation/uploads, retained tables/bucket, inverse follow
index, TTL, opaque scoped cursors, stable timeline identities, conditional writes,
transactional relationship counts, and bounded idempotent feed-batch retries.
It did not switch services or deploy storage.

The account/session PR now implements:

- Real registration with bcryptjs cost 12, salted hashes, conditional alias
  uniqueness, stored public profiles/photos and zero counters. Passwords are
  limited to 72 UTF-8 bytes to prevent truncation; aliases to 100 bytes.
- Encoded/decoded image size limits (2 MiB), extension/MIME/signature checks,
  server-generated S3 keys, safe compensating cleanup and documented ambiguous
  write/orphan limits. A committed account/photo survives session failure, with
  an actionable message to retry login.
- Real login and public profile lookup with no dummy-credential fallback.
- Cryptographically random server tokens stored only as SHA-256 digests,
  server-side inactivity expiry (configurable default 30 minutes), conditional
  sliding refresh, and logout deletion. TTL is cleanup, never authorization.
- Shared factory selection at Lambda composition; services depend on abstractions.
  Every authenticated route validates a stored session. Private feed reads,
  post authors and is-follower actors must match its owner. Client timestamps
  do not control identity or expiry.
- Expected 400/401/403/409 and masked unexpected 500 responses with JSON/CORS;
  client ApiError preserves safe messages and HTTP status. Missing/malformed
  token DTO fields remain 400; unknown/expired/revoked stored sessions return 401.
- SAM session timeout parameter, documented response codes, and registration's
  narrowly scoped user read for duplicate-write reconciliation.

The persistent follows PR now replaces all FollowService FakeData with stored
relationships, counts and directional edge status. Mutations use the session
actor and atomically change the edge plus both account counters. They reject
self-relationships (400), missing accounts (404) and duplicate/absent or conflicting
changes (409); returned count tuples use the selected user's fresh counters.
Lists query both directions, hydrate public profiles, enforce page sizes 1–100,
and preserve the shared/presenter lastUser contract through a domain afterAlias
continuation. The adapter alone derives storage keys; opaque DAO cursors remain
available. Continuation works after the previous edge/profile disappears.

Follower lists use the eventually consistent inverse index, so they can briefly
lag strong edge/count/followee reads. Pages are not snapshots. Failed responses
can follow a successful mutation; refresh status/counts before retrying, and do
not undo committed changes speculatively. Missing hydrated profiles fail rather
than being silently dropped. See docs/PERSISTENT-FOLLOWS.md for exact semantics.
IAM, capacity, retention and resource layout are unchanged in this PR.

The timeline PR now removes the remaining server FakeData. Stories and feeds
query stored rows newest first using exact status IDs, including equal timestamps.
The shared domain/DTO path retains optional IDs, but later page requests must
include them. Posting now requires a stable requestId; the client preserves
pending IDs/content across tab reloads with sessionStorage and retains them on
failure. Existing presenter method signatures are unchanged.

Posts derive author/profile/time/identity from server data. Audience capture
validates all inverse-index candidates against strong edge reads and the stored
follower count. Every inbound relationship change increments a version; a
transaction checks that version/count and creates the story plus frozen-audience
posting intent atomically. Intent records share StoriesTable under !post# keys
and are excluded from public timeline queries by the numeric status-key range.
Feed batches contain at most 25 recipients and checkpoint monotonic progress.
Retries use the original audience/status ID, including after unfollow; new
follows get future posts only. Feed reads never aggregate stories.

This is synchronous delivery with explicit bounds, not a scalability claim:
1,000 recipients, 2,000 candidate edges, 40 capture pages, 300,000-byte intent,
10,000-byte post, and 20-second application budget in a 30-second posting Lambda.
A story and some feeds may be visible before delivery completes; errors do not
undo committed rows. Success requires complete delivery. Pending jobs need a
caller retry using the same author/requestId; there is no worker/scheduler.
SessionStorage loss can lose the client ID, requiring explicit journal recovery;
memory fallback only preserves it in the same service instance. Read
PERSISTENT-TIMELINES.md before claiming recovery guarantees.

The posting role adds scoped journal reads/updates, strong edge reads and a user
condition check. No new tables/indexes, capacity increases, or retention changes.
No persistence resources or new runtime have been deployed. Session validation
still is not transactionally coupled to feature operations; an already authorized
operation can finish after logout.

Next after review: PR 5 deployment and full-system verification on
feature/persistence-verification, including isolated demo data, replacement of
historical dummy deployed tests, and browser checks. After that review/merge,
open the final persistence-integration → main PR and stop for owner review.
Preserve presenter signatures/DTO separation, factory dependency inversion,
follow-time feed semantics, and exact IDs. Large-scale queues/performance remain
deferred. Do not submit to Canvas or merge without owner authorization.

## Local verification (November 20, 2026)

- Shared, server, and web production builds pass.
- Server: **334 tests in 17 suites**; web: **83 tests in nine suites**.
  Jest and @typestrong/ts-mockito cover account lifecycle, failure compensation,
  session boundaries/activity/logout, every authenticated route, forged actors,
  private feeds, DTO privacy, persistent follow invariants/counts, twelve-user
  page chains in both directions, deleted continuation positions, error/CORS and
  client message/status propagation, exact status IDs, frozen-audience version
  races, partial/checkpoint retry, follow-time delivery and tab-reload intent
  recovery. SDK/DAO responses are mocked; these are
  offline contract checks, not live persistence evidence.
- cfn-lint 1.60.1: zero findings. SAM CLI 1.173.0 builds all fourteen functions.
  Missing-package.json notices are expected: esbuild bundles dependencies.
- Scoped AWS managed Guard checks against an offline SAM transform: **13 pass,
  14 skip, five fail**, identical to the integration baseline transformed the
  same way. Existing failures concern concurrency, DLQs, VPC configuration,
  stage logging and inline policies. This is not a compliance pass. See
  docs/PERSISTENT-TIMELINES.md for exact scope, registry revision and local
  placeholder artifact URI limitations.
- Existing web CommonJS/large-chunk warnings remain. bcryptjs 3.0.3 includes its
  TypeScript declarations; @types/bcryptjs 3.0.0 is a deprecated stub and was
  deliberately not added.
- Authorized STS/CloudFormation reads verified the account and development
  stack; see AWS continuation below. No credentials setup, change set, deployment,
  item writes, browser check or deployed lifecycle tests were performed. Historical deployment evidence
  is not evidence for the new runtime. Existing deployed suites still assert
  dummy accounts/counts/statuses and must be updated in PR 5.

From the repository root:

```sh
npm ci
npm run build --workspace tweeter-shared
npm run build --workspace tweeter-server
npm test --workspace tweeter-server
npm run build --workspace tweeter-web
npm test --workspace tweeter-web -- --runInBand
cfn-lint tweeter-server/template.json
sam build --template-file tweeter-server/template.json
```

This machine restored pinned lint/SAM tools through temporary uvx caches:
`/tmp/tweeter-uv-cache`, `/tmp/tweeter-sam-cache`; SAM output is
`/tmp/tweeter-timelines-sam-build`. Guard bindings/rules/results are under
`/tmp/tweeter-guard-cache`, `/tmp/tweeter-accounts-guard-rules` and
`/tmp/tweeter-timelines-*`. Keep lint and SAM independent because SAM pins an
older lint version. `SAM_CLI_TELEMETRY=0` disables
SAM telemetry. None of these temporary paths is a repository dependency.

## AWS continuation

The owner explicitly authorized AWS services on this device November 20. Use
existing authentication; do not copy/create credentials or dump secrets. Fresh
read-only checks through the official AWS MCP server succeeded on November 20:

- STS confirmed account `697589240884` (existing cli-admin identity).
- Region `us-east-1`, stack `tweeter-users-dev`: UPDATE_COMPLETE, 45 resources,
  last updated `2026-11-17T02:58:04.678Z`. The stack has the older fourteen-route
  API and no DynamoDB/S3 persistence resources. This says nothing about other
  account resources or adapter correctness.
- ApiUrl output remains
  `https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev`.
- No live item write, deployment, deletion, role change or public-access change
  was performed. Actual DynamoDB/IAM/TTL/image behavior remains unverified.
- Historical CLI profile is default; verify existing CLI region/profile before
  CLI use if needed. Old failed tweeter-user-api-dev is not authorized for cleanup.

Before any deployment, recheck identity/region/stack and inspect current tables,
bucket/account public-access restrictions and retained resources. The equivalent
read-only CLI checks below remain useful; prefer official AWS MCP tools when
available. Authorization persists; do not ask to set up new credentials merely
because the original source machine lacked configuration.

```sh
aws sts get-caller-identity --profile default
aws configure get region --profile default
aws cloudformation describe-stacks --stack-name tweeter-users-dev --region us-east-1 --profile default
aws cloudformation list-stack-resources --stack-name tweeter-users-dev --region us-east-1 --profile default
```

Use another existing profile/SSO setup if appropriate, and verify the account
before changes. Check table capacity, stack state and bucket/account public-read
constraints; do not weaken account-wide restrictions for profile images. Storage
remains 1 RCU/1 WCU per table/index (6 of each total), with retained resources.
The 84,605-byte source template needs packaged deployment through S3, never an
inline CloudFormation request. Reuse the existing stack, review change sets for
replacements/retention, and follow the approved PR 5 deployment scope.

Deferred live evidence: conditional writes/transactions, inverse-index paging
and propagation, TTL, real session refresh/delete races, actual Lambda IAM,
S3 upload/public GET/cleanup, and the full account/follow/post/client lifecycle.
Use uniquely scoped records and preserve status identity on retries. Never reset
shared tables or delete unrelated data. Record dates, actual results, and limits.
Existing deployed Jest tests and Swagger export remain historical until PR 5.
Preserve completed owner browser notes in docs/VERIFICATION.md.

On a fresh clone, ignored tweeter-web/.env.local may be absent. Copy .env.example
and set VITE_API_URL to the verified stack output; restart Vite/rebuild. Never
put AWS credentials in frontend settings. Public API stages have briefly returned
403 after deployments; verify actual public URLs after stack completion.

## Review and attribution rules

One PR at a time, targeting `feature/persistence-integration`. Use `gh` for PR
management. Stop for owner review; never merge, force-push, rewrite pushed history
or submit to Canvas without explicit authorization. Keep main unchanged until
persistence is complete and the final integration merge is owner-authorized.

Use meaningful incremental conventional commits with actual dates and behavior
based descriptions, never course/rubric/milestone steps or padded history. Every
created/modified TypeScript file starts with
`// AI-assisted: see AI-ATTRIBUTION.md`. Append attribution for **each commit**,
listing every affected file including attribution itself, Tool: OpenAI Codex,
a concrete Task and Review: TODO. Preserve completed owner reviews verbatim.
Use Jest and ts-mockito, real domain objects for serialization, and injected
collaborators. Update this handoff in each PR. Do not spawn subagents unless asked.

References and approved commit boundaries: docs/PERSISTENCE-PLAN.md.
Requirements: https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4a/milestone-4a.md
FAQ: https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4a/milestone-4-faq.md
Behavior: https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/project-overview/tweeter.md

`python3 scripts/package-source.py` regenerates ignored source ZIP/manifest;
`docs/diagrams/` has editable PlantUML/PDF instructions. Regenerate deliverables
after relevant final changes; no submission is authorized.
