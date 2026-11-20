# Tweeter development handoff

Updated November 20, 2026 (America/Denver). Read `docs/PERSISTENCE-PLAN.md`,
`docs/PERSISTENCE-STORAGE.md`, `docs/ACCOUNTS-AND-SESSIONS.md`,
`docs/PERSISTENT-FOLLOWS.md`, and `AI-ATTRIBUTION.md` before continuing. The
persistence plan is owner-approved.

## Repository and review state

- Repository: https://github.com/BYU-Seamus/tweeter
- `origin/main`: `93858b1`, containing prior integration PR #11. Local `main`
  points to `e345f73` and differs from origin; this work did not move either ref.
  Preserve the local branch and do not reset/push it as part of persistence work.
- Persistence integration branch: `feature/persistence-integration`, currently
  `7023157` after PR #13 merged. GitHub confirmed PR #13 MERGED on this restart
  (merge timestamp November 19 UTC); there were no open PRs before this work.
  Completed owner attribution reviews remain preserved verbatim.
- Current topic branch: `feature/persistent-follows`, freshly created from that
  updated integration branch, implementing persistence PR 3.
- Persistent follow implementation is ready for owner review. Find its PR with
  `gh pr list --head feature/persistent-follows --state open`; it targets
  `feature/persistence-integration`. Stop for that review. Do not merge it or
  start PR 4 without owner direction after merge/closure.
- No changes to main, no AWS resource calls/deployment, and no Canvas submission in
  this PR. PRs #3–#10 and #11 belong to the completed previous integration.
  PRs #1/#2 were abandoned. Do not resume those workflows.

## Restart procedure

1. Inspect `git status --short --branch`; preserve local changes and read any
   applicable AGENTS.md. Do not reset, clean, or overwrite work.
2. Fetch origin and inspect open PRs with `gh`. Read the persistent follows PR's
   actual reviews/comments. If it remains open, address requested revisions
   only, then stop for owner review. Do not treat a new session as permission to
   merge or start PR 4.
3. Restore dependencies with `npm ci`, build shared code, then run relevant
   checks. Temporary tooling under `/tmp` is disposable and not transferred
   between machines. Do not repeat checks merely to pad work.
4. Once the persistent follows PR is merged with owner authorization and next-task
   direction is clear, fetch the updated integration branch and create a fresh
   `feature/persistent-timelines` branch from it. Never stack topic branches.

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

**Only StatusService still uses FakeData after authorization.** Stories, feeds
and posts are not persistent. A new account's stored timeline is empty, but status
endpoints still return dummy pages until PR 4. Partial fanout recovery and
follow-time delivery semantics remain PR 4 work. Session validation is not
transactionally coupled to feature actions; an already authorized operation may
finish after logout. No completed persistent-app, live durability, or scalability
claim is justified.

Next after review: PR 4 stored stories and precomputed feeds, then PR 5 deployed
lifecycle tests, isolated demo setup, deployment and full-system verification.
Preserve presenter signatures and DTO separation. Services must never instantiate
concrete DAOs. No old-post backfill on follow; previously delivered posts survive
unfollow. Stable IDs/cursors must handle equal timestamps. Large-scale queues and
performance work remain deferred.

## Local verification (November 20, 2026)

- Shared, server, and web production builds pass.
- Server: **282 tests in 14 suites**; web: **76 tests in eight suites**.
  Jest and @typestrong/ts-mockito cover account lifecycle, failure compensation,
  session boundaries/activity/logout, every authenticated route, forged actors,
  private feeds, DTO privacy, persistent follow invariants/counts, twelve-user
  page chains in both directions, deleted continuation positions, error/CORS and
  client message/status propagation. SDK/DAO responses are mocked; these are
  offline contract checks, not live persistence evidence.
- cfn-lint 1.60.1: zero findings. SAM CLI 1.173.0 builds all fourteen functions.
  Missing-package.json notices are expected: esbuild bundles dependencies.
- Scoped AWS managed Guard checks against an offline SAM transform: **13 pass,
  14 skip, five fail**, identical to the integration baseline transformed the
  same way. Existing failures concern concurrency, DLQs, VPC configuration,
  stage logging and inline policies. This is not a compliance pass. See
  docs/PERSISTENT-FOLLOWS.md for exact scope, registry revision and local
  placeholder artifact URI limitations.
- Existing web CommonJS/large-chunk warnings remain. bcryptjs 3.0.3 includes its
  TypeScript declarations; @types/bcryptjs 3.0.0 is a deprecated stub and was
  deliberately not added.
- No live resource inspection, credentials setup, change set, deployment,
  browser check or deployed test was performed. Historical deployment evidence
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
`/tmp/tweeter-follows-final-sam-build`. Guard bindings/rules/results are under
`/tmp/tweeter-guard-cache`, `/tmp/tweeter-accounts-guard-rules` and
`/tmp/tweeter-follows-*`. Keep lint and SAM independent because SAM pins an older lint version. `SAM_CLI_TELEMETRY=0` disables
SAM telemetry. None of these temporary paths is a repository dependency.

## AWS continuation

The owner reports existing AWS CLI authentication on this machine. The earlier
deferral was an environment limitation, not a prohibition. Use existing auth;
do not copy/create credentials or dump secrets. Before eligible live checks,
verify identity, region and resources. The following is historical context,
not a fresh inspection:

- Account `697589240884`, region `us-east-1`, profile `default`.
- Active stack `tweeter-users-dev`; old failed `tweeter-user-api-dev` is not
  authorized for deletion or unsolicited cleanup.
- API: `https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev`.
- Fourteen routes documented in docs/api/README.md and the source SAM template.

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
The 81,390-byte source template needs packaged deployment through S3, never an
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
