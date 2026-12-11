# Stored timelines and resumable feed delivery

Implemented locally November 20, 2026 on `feature/persistent-timelines`, from
`c933216` after PR #14 merged. No server service now uses FakeData. This is
the persistence PR 4 implementation record. The subsequent November 30 deployment
and live evidence are in [PERSISTENCE-VERIFICATION.md](PERSISTENCE-VERIFICATION.md).
Browser verification remains pending; the checks below retain their PR 4 scope.

## Current posting runtime

The posting protocol described below is the original synchronous fanout design.
The deployed runtime now accepts posts against versioned follower history and
delivers feeds through two SQS queues, with an outbox, immutable chunks, and saved
checkpoints. Use [the current runtime guide](ASYNC-RUNTIME.md) for current behavior
and rollout instructions, and [the latest verification record](ASYNC-VERIFICATION.md)
for deployment and measurement results. The sections below remain useful as the
historical timeline implementation record.

## Identity, authorization, and pagination

Posts use the authenticated session owner, the stored public profile, server time,
and a random status suffix. A mismatched submitted author returns 403; the client
cannot choose the stored profile, timestamp or status identity. Content must be
nonblank and at most 10,000 UTF-8 bytes, checked before constructing domain status
segments. Passwords/session records remain outside public DTOs.

Persisted StatusDto/domain objects carry `id`, the complete ordered status key:
16 timestamp digits, `#`, and a unique suffix. Equal-time, equal-text statuses
remain distinct. DTO and domain-JSON roundtrips retain this identity. The optional
field preserves old domain-object construction, but subsequent timeline requests
must supply the returned last item's exact ID. Missing/invalid legacy cursor IDs
return 400 with a reload message; they never restart or guess by timestamp.

Presenter/service signatures remain unchanged. `lastItem: null` starts a timeline;
subsequent serialized lastItem DTOs include their ID. The service passes a domain
afterId to the DAO; only the adapter constructs storage keys. Internal opaque DAO
cursors remain supported and cannot be combined with afterId. Owner/list scoping
still protects partitions; using an ID from another list merely seeks within the
requested partition. Feed access is restricted to the session owner. Authenticated
story reads can target another author; an empty/missing partition returns an empty
page. Pages use sizes 1–100, query newest first with strong consistency, and may
require an empty terminal request after a full final page. They are not snapshots.

Feed reads query only precomputed feed rows, never followed authors' stories.
Story/feed rows store the public author snapshot. Posting journal keys start with
`!post#`; timeline queries use a numeric status-key range so journals cannot enter
public pages or produce filtered empty continuation loops.

## Freeze the audience before delivery

An inverse-index query alone cannot establish a complete current follower set.
The service reads the author's stored followerCount and relationshipVersion,
queries all candidate follower pages, and validates each candidate with a strongly
consistent directional edge read. Removed index entries are excluded; duplicate
candidates are deduplicated. The resulting set must match the stored count or
posting returns 503 for a later retry, without creating a story.

Every follow/unfollow transaction now increments the target author's inbound
relationshipVersion alongside the edge/count changes. The posting transaction
checks that the same version and count still hold, then atomically creates both
the story and an immutable posting intent with its complete recipient set. A
missing version means zero for existing rows; subsequent changes increment it.
This version check detects even a follow/unfollow cycle that returns to the same
count and prevents audience changes between capture and commit. If it fails, the
request returns 409 or resumes a concurrently created intent with the same key.
Correctness relies on the transactional relationship/count invariants; live
transaction/index behavior remains a PR 5 verification requirement.

The posting transaction is the membership boundary. Later follows receive future
posts only; retries never recapture the audience. Users who unfollow after that
boundary still receive that captured post, and older feed rows remain. Neither
follow nor unfollow writes/backfills/deletes timeline rows. Self-follow remains
prohibited, so authors are not implicitly added to their own feed.

## Durable retry and partial-failure behavior

`PostStatusRequest` now requires a stable author-scoped `requestId` (16–100
letters/digits/underscore/hyphen). A new post generates a fresh intent ID; retries
must reuse it with unchanged content. Reuse with different content returns 409.
The web client stores pending intent IDs/content per author in sessionStorage,
without tokens, and reuses them even when the presenter creates a new Status or
the tab reloads. It clears an intent only after success. Distinct posts can remain
pending independently. Identical content after a confirmed success is a new post.

Posting intents live in StoriesTable beside story rows and contain the immutable
status, frozen recipients and a delivered offset. Delivery uses batches of at
most 25 and the existing bounded unprocessed-write retries. Stable recipient/
status keys make replayed batches idempotent. After each successful batch a
conditional update advances progress; concurrent newer progress is accepted.
If a checkpoint response is lost, replay can rewrite the same rows safely.

A retry reads the durable intent first and resumes from its offset, using its
original ID/time/profile/audience. It does not query current followers. Completed
intents return success without another story or feed write, including after a
lost successful response. Complete records remain retained for idempotency; there
is no expiry or automatic cleanup for them in this PR.

Only fully delivered intents return success. Retry exhaustion, budget expiry or
checkpoint/storage failures leave recoverable progress and return an error;
expected delivery failures use 503 with a retry message. An uncertain initial
transaction failure can return a masked 500; retrying the same requestId discovers
whether the intent committed. The story can already be visible and some feeds
can already contain it before completion. Multi-recipient delivery is not atomic,
and an error does not undo committed story/feed rows.

There is no background worker or automatic recovery scheduler: a pending intent
needs a caller retry with the same author/requestId. SessionStorage survives a tab
reload but not all browser session loss; unavailable/quota-failed storage falls
back to memory in the same service instance. Losing that client ID requires
explicit recovery using the retained journal; sending a new ID represents a new
post and may duplicate the user's intended content. This limitation must be
included in final verification/demo guidance.

## Bounds, resources, and API errors

This is synchronous delivery for small datasets. It caps the audience at 1,000,
examined index candidates at 2,000, capture pages at 40, serialized intent size at
300,000 bytes, and application processing budget at 20 seconds. Limits reject or
leave a pending intent rather than silently truncating recipients. The posting
Lambda timeout is 30 seconds, leaving headroom; an SDK call can still outlast the
application budget, in which case retained intent/checkpoint state supports retry.
Low provisioned capacity can cause throttling and repeated retries. No throughput
or large-scale availability guarantee is made; queued fanout remains deferred.

No new table, index, bucket, capacity, or retention setting is introduced. The
posting role gains only StoriesTable GetItem/UpdateItem, UsersTable
ConditionCheckItem, and FollowsTable GetItem. Existing story puts, follower queries,
feed batch writes and user/session access remain scoped to their resources.
IAM Policy Autopilot 0.4.0 confirmed the operation actions; unrelated wildcard,
replication and KMS suggestions were not adopted.

400 covers malformed fields, invalid IDs/cursors, oversized posts, or oversized
serialized intents; 401 invalid sessions; 403 forged authors/private feeds; 404 a
missing posting author; 409 conflicting intents/audience changes; 503 incomplete
capture/delivery or synchronous limits. Unexpected errors remain masked 500s.
Every proxy response retains JSON/CORS and SAM retains OPTIONS/gateway CORS.
Deploy the coordinated client/shared/server changes together: old posting bodies
without requestId and old page cursors without IDs no longer suffice.

## Verification (November 20, 2026, America/Denver)

- Shared/server/web production builds pass. Jest: **334 server tests in 17
  suites**, **83 web tests in nine suites**. Existing CommonJS/chunk and npm/Node
  version warnings remain; local main's unrelated warning fix was not moved.
- Tests cover 52 recipients across multiple pages/three batches, stale/missing
  index entries, transactional version conflicts, concurrent intent creation,
  partial fanout/checkpoint loss, completed retries, budget/size limits, actor
  spoofing, private feeds, DTO privacy and browser reload/response-loss recovery.
  A real-service lifecycle verifies follow gets future posts only and unfollow
  preserves delivered rows. Real handler/service/adapter paths traverse 12
  equal-time statuses in each direction without duplicates/gaps and preserve
  exact IDs through terminal requests. Collaborators/SDK replies are mocked;
  these checks do not prove live DynamoDB semantics.
- cfn-lint 1.60.1: zero findings. SAM CLI 1.173.0 basic validation and fourteen
  function builds pass. All 62 local OpenAPI references resolve. The 84,605-byte
  source template needs packaged deployment through S3.
- Managed Lambda/API Gateway/IAM Guard checks on offline SAM transforms:
  **13 pass, 14 skip, five fail**, identical to a fresh integration baseline.
  Failures remain concurrency, DLQ, VPC, stage logging and inline policies;
  this is not a compliance pass. Registry revision:
  `7f7340c26ae5d5e8874651dbffeb12e0e9f505b6`. Transforms use a placeholder
  artifact S3 URI and static execution-policy ARN, not a deployed change set.
- Authorized read-only AWS checks succeeded: STS account `697589240884`, and
  `tweeter-users-dev` in `us-east-1` is UPDATE_COMPLETE with 45 stack resources,
  the expected API URL, and no DynamoDB/S3 resources in that stack. Its last
  update is `2026-11-17T02:58:04.678Z`, before persistence. Authentication/resource
  context is now verified; adapter IAM/data/index/TTL/S3 behavior is not.
- No deployment, item writes, load tests or browser/live lifecycle checks were
  performed. PR 5 must deploy/review the packaged change set and verify the real
  transaction/checkpoint/version semantics, index lag, actual roles, retained
  images, synchronous bounds, request-ID recovery and the full user lifecycle.
  Existing deployed tests/Swagger remain historical and must be replaced there.

Temporary build/Guard/analysis artifacts are under `/tmp/tweeter-timelines-*`.
See DEVELOPMENT-HANDOFF.md for the owner review gate and next eligible branch.
