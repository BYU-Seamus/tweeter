# Persistent relationships and counts

Implemented locally November 20, 2026 on `feature/persistent-follows`, from
`feature/persistence-integration` at `7023157` after PR #13 merged. This is
persistence PR 3. No live DynamoDB operations, deployment, or AWS resource
inspection was performed for that PR. [Persistent timelines](PERSISTENT-TIMELINES.md)
were subsequently implemented; this document retains the follow PR verification
scope. The November 30 integrated deployment and live evidence are in
[PERSISTENCE-VERIFICATION.md](PERSISTENCE-VERIFICATION.md); browser checks remain pending.

## Operations and invariants

FollowService now uses DAOFactory for every relationship operation; it never
constructs an AWS adapter. The Lambda composition root injects the factory,
AuthorizationService and clock. Every operation authorizes the stored session
once. Follow/unfollow derive the follower alias from that session and use only
the target alias from the submitted User; client profile fields are not trusted.

Before mutation the service checks that both accounts exist and rejects self
relationships. The existing DynamoFollowDAO changes the edge, actor followee
count, and target follower count in one conditional transaction. Conditional
edge creation/deletion rejects duplicates and missing relationships; account
conditions prevent phantom users and negative counts. The service never writes
counters separately or compensates a failed response with an inverse mutation.

After a successful transaction a consistent target-account read returns
`[followerCount, followeeCount]`, preserving the presenter's displayed-user tuple
order. This is a fresh read, not a snapshot tied to that transaction: concurrent
changes may already be reflected. Count endpoints read stored account counters,
including zero, without counting edges. Is-follower reads the directional edge
consistently and requires its actor to match the session. A missing edge returns
false, including when the selected alias has no account; it does not look up
profiles or infer reverse relationships.

Expected errors retain JSON/CORS and useful messages:

| Status | Behavior |
| --- | --- |
| 400 | Self-follow/unfollow, malformed input, invalid page size or continuation |
| 401 | Invalid/expired/revoked session |
| 403 | Forged is-follower actor |
| 404 | Missing account on count/page/mutation operations |
| 409 | Duplicate follow, absent unfollow, or transaction condition conflict |
| 500 | Masked storage/outage or unexpected error |

If the transaction commits but the response read fails, the relationship remains
committed. A transport failure may also leave its outcome uncertain. The service
does not blindly replay or undo such a mutation. Refresh stored status/counts
before deciding what to do next; a repeated same-state action can return 409
without changing counters again. Concurrent opposite actions still represent
separate changes. These offline tests do not prove DynamoDB transaction behavior
or network retry semantics; live races remain a final-verification task.

## Pagination and public profiles

Followee lists query the base follower partition with strong consistency.
Follower lists query FolloweeIndex with eventual consistency. Both preserve
ascending alias order and hydrate each related alias through UserDAO into a
public User DTO. Credentials, counts and edge timestamps are never returned in
the list. Authenticated viewers can read another user's public relationship lists.

The shared request/response shape and presenter signatures are unchanged:
`lastUser: null` starts a list, and the last returned User DTO continues it.
Only that user's alias determines the position. The service passes a domain
`afterAlias` to FollowDAO; only the adapter translates owner/direction/alias into
DynamoDB key attributes. Each list has one edge per other alias, so this is the
complete sort position. No hidden client cache, User cursor property, or shared
AWS key encoding is needed. The DAO still accepts its original opaque cursor;
supplying both continuation forms is rejected.

Continuation does not require the previous edge/profile to exist. It seeks
strictly after that alias within the newly requested owner and list direction;
an unknown alias establishes a position rather than restarting the list. This
also means reusing an alias from a different list repositions the requested list,
without exposing another partition. Opaque DAO cursors retain their stricter
owner/direction checks.

Requested page sizes must be integers from 1 through 100; empty lists are valid. `hasMore` follows the adapter's
continuation marker; a full last page may require an empty terminal request.
No profile filtering is performed: missing related accounts are treated as
masked storage errors because dropping a row could lose the exact continuation
position. Account deletion is not a supported app operation. An impossible empty
nonterminal page also fails instead of looping forever.

Index propagation can temporarily disagree with strongly read edge status and
stored counts after follow/unfollow. Pages are not snapshots: concurrent inserts
before the continuation position may require restarting to observe, and changes
at a previously visited alias are not revisited. In live tests, poll with a
bounded deadline for follower-index convergence, then traverse a quiescent list;
do not weaken count/status expectations or assume immediate inverse-index
visibility. Following does not backfill timelines, and unfollowing does not
remove feeds; no timeline storage is touched by this PR.

## Local verification (November 20, 2026, America/Denver)

- All shared/server/web production builds pass. Jest: **282 server tests in
  14 suites**, **76 web tests in eight suites**. Existing web CommonJS/chunk
  warnings and the existing npm/Node version warning remain.
- Unit tests isolate factories, DAOs, authorization, or SDK clients with
  ts-mockito. Coverage includes missing users, zero and directional counts,
  session-derived actors, self/duplicate/absent relationships, concurrent success
  and conflict, transaction/read failures, DTO privacy, and HTTP/CORS messages.
- Real handler/service/Dynamo adapter paths paginate twelve users in each
  direction across serialized requests, check exact continuation keys, continue
  after an unavailable previous profile, and verify empty terminal pages and
  no duplicate/gap in fixture output. Query responses are mocked: these are
  offline contract tests, not deployed persistence evidence.
- cfn-lint 1.60.1: zero findings; SAM CLI 1.173.0 basic validation and builds pass
  for all fourteen functions. All local OpenAPI references resolve. The source
  template is 81,390 bytes and needs packaged deployment through S3.
- Managed Lambda/API Gateway/IAM Guard checks on an offline SAM transform:
  **13 pass, 14 skip, five fail**, identical to a freshly transformed integration
  baseline. Registry revision `7f7340c26ae5d5e8874651dbffeb12e0e9f505b6`.
  Existing failures concern concurrency, DLQs, VPC configuration, stage logging
  and inline policies. This is not a compliance pass. Offline transforms use a
  placeholder artifact S3 URI and static basic-execution-policy ARN, as in the
  account/session PR; they do not validate actual role enforcement/deployability.
- No IAM, capacity, retention, index, bucket, or table resource changes. The
  existing follow roles already grant user reads, edge reads/queries and the
  relevant transactional write actions. SAM edits describe real behavior, add
  expected 404 responses, and document/enforce the API's page-size maximum.
- No live resource calls, change set, deployed test, browser test or deployment.
  PR 5 must verify real transactions/counter invariants, retried/concurrent
  changes, scoped IAM and inverse-index propagation, then update deployed tests
  and the historical Swagger export. Preserve existing owner verification notes.

Current review gate and the next eligible branch are in DEVELOPMENT-HANDOFF.md.
Temporary lint/SAM caches remain under `/tmp/tweeter-uv-cache` and
`/tmp/tweeter-sam-cache`; follows build/Guard output is under
`/tmp/tweeter-follows-*`. These paths are disposable.
