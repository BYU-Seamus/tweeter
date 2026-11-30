# Accounts, sessions, and authorization

Implemented locally November 18, 2026 on `feature/accounts-and-sessions` after
PR #12 merged into `feature/persistence-integration`. This is persistence PR 2.
This document records the account/session PR scope; follow persistence is now
implemented locally in [PERSISTENT-FOLLOWS.md](PERSISTENT-FOLLOWS.md).
No AWS resource inspection, change set, deployment, or live test was performed
for this PR. The subsequent November 30 deployment, live checks and refreshed API
export are recorded in [PERSISTENCE-VERIFICATION.md](PERSISTENCE-VERIFICATION.md).
The verification sections below retain the original account/session PR scope.

## Runtime and credentials

All fourteen Lambda entry points receive services from `handler/Services.ts`.
That composition root selects AwsDAOFactory and reuses it across warm invocations.
Services use the database-agnostic factory and AuthorizationService; tests inject
mocked DAOs/factories and clocks. There is no production dummy-login fallback.

Registration validates required fields, a 100-byte alias limit, and a 72-byte
UTF-8 password limit. It uses bcryptjs 3.0.3 with a fresh salt and cost 12. The
72-byte limit prevents bcrypt's silent password truncation. Passwords are not
trimmed or otherwise normalized before hashing/comparison. bcryptjs includes its
TypeScript declarations; `@types/bcryptjs` 3.0.0 is a deprecated stub and is not
needed. Login compares a real bcrypt hash even for an unknown alias, and returns
the same 401 message for an unknown alias or incorrect password.

Photos accept case-insensitive png/jpg/jpeg/gif/webp extensions. Encoded length
is bounded before base64 validation and decoding; decoded size is capped at
2 MiB. The image DAO independently checks size, MIME, and signatures before S3
upload. Only server-generated image keys/URLs are stored. A conditional user
create protects alias uniqueness and initializes both counters to zero.
Only the public profile is converted to a shared User DTO; password hashes and
session records never leave the server.

## Registration failures

- Validation, hashing, or rejected upload prevents account/session creation.
- On a conditional alias conflict, registration reads the account consistently
  before deleting its own upload. If the existing account refers to that URL,
  the upload is preserved: an SDK retry may have reported a conflict after an
  earlier attempt committed. An unrelated duplicate's photo is never deleted.
- On a storage transport failure, the account write outcome is uncertain. Even
  a currently absent read cannot prove a delayed write will not commit, so the
  photo is preserved. If conflict reconciliation itself fails, it is preserved
  as well. Cleanup failures retain the original error. These paths can leave
  orphaned photos requiring manual reconciliation; there is no durable cleanup
  queue or automatic orphan collection in this PR.
- Once account creation succeeds, a session failure retains the account/photo
  and returns `Account created, but sign-in failed. Please log in.` Login can
  recover without recreating the account. An ambiguous session write can leave
  an inaccessible session that expires normally; no bearer token is disclosed
  on the failed request.

Registration does not create relationship or timeline rows. Feeds and stories
were still temporary at this PR boundary; PR 4 subsequently replaced them with
persistent timelines. The integrated runtime is now deployed; see the verification
record above rather than deploying this historical intermediate branch.

## Session rules

Server tokens use 32 cryptographically random bytes, encoded as base64url. Only a
SHA-256 digest is stored with the owning alias, server activity time, and expiry.
The returned AuthToken timestamp remains compatible with existing DTOs but is
never used to authenticate, identify an actor, or calculate expiry.

Each authenticated request reads the session consistently, rejects it at
`expiresAt <= serverNow`, then conditionally refreshes activity and expiry.
`SessionInactivityMinutes` is a SAM parameter (default 30, range 1–1440) exposed
as `SESSION_INACTIVITY_MINUTES`. Tests inject millisecond timeouts and clocks.
DynamoDB TTL is eventual cleanup only; expired rows cannot authorize a request.
Refresh remains monotonic and cannot recreate a deleted row. Logout checks the
session and deletes its digest without refreshing it. An operation already
authorized before logout can finish; subsequent validations and refreshes fail.
There is no distributed transaction between authorization and feature actions.

Login and registration establish identity from credentials. All other routes
require an active stored session. Public profile/story/relationship reads retain
their authenticated behavior. Feed reads require the session owner's alias.
Posted-author and is-follower actor aliases must match the session; mismatches
return 403. Follow/unfollow take a target only and validate the current session;
actual relationship writes and server-derived fanout authors remain PRs 3/4.

## HTTP and client behavior

Expected failures use `{ success: false, message }` with JSON and CORS:

| Status | Meaning |
| --- | --- |
| 400 | Malformed request/DTO, invalid photo, excessive photo size, invalid credentials format |
| 401 | Wrong credentials, missing stored session, expired/revoked bearer token |
| 403 | Attempt to use another account's identity or private feed |
| 409 | Duplicate alias or adapter-neutral storage conflict |
| 500 | Unexpected failure (masked), or the explicit recoverable sign-in failure above |

Missing/malformed token DTO fields remain 400 for compatibility; correctly shaped
but invalid tokens return 401. SAM still supplies OPTIONS preflight and gateway
error CORS. The client ApiError preserves HTTP status and the safe server message
without changing existing presenter/service signatures. Existing error presenters
can display duplicate-alias, login, expiry, and image-size explanations.

SAM adds only user-table GetItem to the registration role for conflict
reconciliation; session read/update/delete permissions already exist on the
relevant roles. Other storage resources, capacities, and retention remain as in
PR #12. The source template is 78,570 bytes and requires packaged deployment.

## Verification (November 18, 2026, America/Denver)

- Shared, server, and web production builds pass. Server: **233 tests in 13
  suites**; web: **72 tests in eight suites**. Tests use Jest and ts-mockito.
  Existing web CommonJS/large-chunk warnings remain.
- Tests cover salted hashing, valid/invalid login, duplicate aliases, oversized
  photos, upload/creation/session failures, cleanup/ambiguous-write behavior,
  public-profile isolation, token generation/digests, expiry boundaries, sliding
  refresh, logout, conditional refresh failure, all twelve authenticated routes,
  forged actors, private feeds, JSON/CORS, and client error status/messages.
- cfn-lint 1.60.1: zero errors, warnings, or informational findings. SAM CLI
  1.173.0 basic validation and builds pass for all fourteen functions. Missing-package.json notices are expected
  because esbuild has already bundled the runtime dependencies, including bcrypt.
- AWS managed Guard Lambda/API Gateway/IAM checks against an **offline SAM
  transform**: **13 pass, 14 skip, five fail**, identical to the integration
  baseline transformed the same way. Failures concern reserved concurrency, DLQs,
  VPC configuration, stage access logging, and inline IAM policies. This is not a
  compliance pass. Guard registry revision:
  `7f7340c26ae5d5e8874651dbffeb12e0e9f505b6`. The transform uses a local placeholder
  S3 artifact URI and a static basic-execution-policy ARN; it is not a packaged
  change set or proof of deployability/IAM enforcement. Storage managed rules
  were outside this scoped Guard run.
- IAM Policy Autopilot 0.4.0 analyzed the account/session adapters; its broad
  wildcard/replication/KMS recommendations were not adopted. The existing
  per-function policies retain concrete resource references and add only the
  needed user read to registration.
- No AWS calls, service pre-deployment validation, live IAM/storage checks,
  browser checks, or deployment. Full live verification remains PR 5. Existing
  deployed Jest suites still assert dummy account behavior and must be updated
  there before testing the persistent runtime.

Temporary validation caches/builds/rule checkout are under `/tmp/tweeter-*` and
are disposable. Read DEVELOPMENT-HANDOFF.md for the next review gate and restart
instructions; never treat these local results as deployed evidence.
