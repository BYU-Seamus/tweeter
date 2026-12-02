# Persistent development deployment verification

Verified November 30, 2026 (America/Denver), on
`feature/persistence-verification` after PR #15 merged into
`feature/persistence-integration`. The persistent runtime is deployed. Automated
and scoped AWS checks below passed; **browser verification is still pending**.
The approved [plan](PERSISTENCE-PLAN.md) requires those owner checks before full
verification is complete. Earlier owner notes in [VERIFICATION.md](VERIFICATION.md)
remain historical evidence for the previous dummy deployment.

## Deployment and validation

- Account `697589240884`, region `us-east-1`, existing stack `tweeter-users-dev`.
  Existing authentication was used; no credentials were copied or created.
- API: `https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev`.
  Change set `persistent-runtime-20261130` was reviewed before execution:
  eight additions, thirty modifications, and removal of the previous API
  deployment only. No existing resource replacement. Change-set validation
  succeeded without validation-error events. Stack finished `UPDATE_COMPLETE`
  with 52 resources; update started `2026-11-30T20:29:54.251Z`.
- Fourteen bundled Lambdas share one ZIP, SHA-256
  `5cc8c9f39ca0676e29029f431f3c9dd6dacb465302a597e41a1666a785ff1639`.
  The packaged template SHA-256 is
  `771665d1360c6d81159f30edd1878a460e43691f4628f4501b0fe573b2691cf7`.
  Both were uploaded with AES256 encryption into the existing SAM artifact
  bucket. The 84,802-byte packaged template was supplied through S3.
- cfn-lint 1.60.1: zero findings. SAM CLI 1.173.0: all fourteen functions build.
  Scoped managed Guard checks on an offline SAM transform: **13 pass, 14 skip,
  five fail**, matching the prior baseline. Failures concern concurrency, DLQs,
  VPC attachment, stage logging and inline IAM policies. This is not a compliance
  pass; rule scope and limitations are in [PERSISTENT-TIMELINES.md](PERSISTENT-TIMELINES.md).
- No configured CloudTrail trail was found. Durable audit retention is unverified.
  Account-level S3 public-access configuration was absent; it was not changed.
  No main ref, unrelated stack, shared capacity or account security setting changed.

| Logical resource | Deployed physical name |
| --- | --- |
| UsersTable | `tweeter-users-dev-UsersTable-IJMBH66A26SP` |
| SessionsTable | `tweeter-users-dev-SessionsTable-SL3ZDEXIMV4N` |
| FollowsTable | `tweeter-users-dev-FollowsTable-2EBKVHDMZF89` |
| StoriesTable | `tweeter-users-dev-StoriesTable-1VKFG2TSM1PTU` |
| FeedsTable | `tweeter-users-dev-FeedsTable-3KKTL5TN4835` |
| ProfileImageBucket | `tweeter-users-dev-profileimagebucket-dir1gd5jp3xc` |

All five tables and `FolloweeIndex` were ACTIVE. Each table/index has 1 RCU and
1 WCU (six of each total), and resources retain their source retention policies.
Sessions TTL is ENABLED on `ttl`. S3 uses AES256 default encryption,
BucketOwnerEnforced ownership and blocked/ignored ACLs. Public GetObject is
limited to `image/*`; the policy also denies insecure transport.

## Results and limits

| Check | Actual result |
| --- | --- |
| Shared, server, web production builds | Pass |
| Server Jest | 334 tests / 17 suites pass |
| Web Jest | 83 tests / nine suites pass |
| Integration/demo TypeScript | Pass |
| Real deployed Jest, no mocks | 29 tests / two suites pass |
| API export | `2026-11-30-persistent-api` published to dev; 14 described POST methods with proxy integrations and persistent error definitions |
| Sequence PDF | Regenerated as one vector page; PNG visually checked for clipping, overlap and warnings |
| Browser | No enabled apps/browsers in computer-use inventory; owner checklist below remains open |

The deployed Jest suite uses new `@it-<random-scope>-...` accounts through the
actual ServerFacade, ClientCommunicator and StatusService, plus direct HTTP.
It checks registration and public PNG retrieval, correct/incorrect credentials,
duplicate aliases, public DTO privacy, stored counts/edges, both relationship
directions, more than ten posts, exact-ID pagination, completed-intent retries,
fresh-login durability, private-feed/forged-actor denial, logout revocation,
follow-time delivery and retained feed history after unfollow. All fourteen
routes have success, malformed-request and OPTIONS/CORS checks; expected
401/403/404/409 responses and oversized-image/post rejection are exercised.
Its posting helper retries only 503 with the same intent; unexpected 500s fail.

Additional scoped live probes used an independently registered `@it-probe-...`
account. These are operator-run diagnostics, not extra Jest test counts:

- A consistent session read before/after public `/user/get` showed activity
  advancing and `expiresAt - lastActivity = 1,800,000` milliseconds. Only that
  test session's expiry was then set in the past while its TTL stayed an hour
  ahead: the public API returned 401 and the row was still present. The expired
  fixture was deleted conditionally by its owning alias. Global timeout unchanged.
- Six concurrent activity calls and logout all returned 200 in this run. A later
  request returned 401; consistent GetItem confirmed the session absent. This
  demonstrates the observed interleaving, not exhaustive race coverage. Offline
  tests cover refresh/delete orderings; an operation already authorized may finish
  after logout.
- Duplicate registration with a valid image returned 409; the complete image
  key inventory was identical before and after (35 objects), confirming
  compensating cleanup. Anonymous image PUT returned 403. An owned temporary
  object outside `image/` returned 403 to anonymous GET, then was deleted.
- Two manually inserted story rows with identical timestamps and distinct IDs
  traversed one-item public API pages in exact descending order without repeats.
  A separate manually inserted journal represented a frozen 27-recipient audience,
  25 delivered feed rows and progress 25. Its recipients were synthetic scoped
  partitions, not a claim that the API captured that graph. Retrying through the
  real posting Lambda returned 200, persisted progress 27, and consistent reads
  found all 27 feed rows with no unprocessed keys. Repeating that completed intent
  returned 200 with one story and one journal. All 31 owned diagnostic rows were
  removed. Normal audience capture/fanout is independently exercised by the demo.
- IAM simulation confirmed eight expected decisions: feed role cannot write
  users; profile role cannot query stories; follow role cannot delete edges;
  login role cannot upload images; registration role can delete image objects;
  posting role can condition-check users, read edges and update its journal.
  These negative decisions are simulations. Actual positive permissions are
  evidenced by the application calls above, not by simulation alone.

Two early demo attempts returned masked 500s. The first stopped after twelve
follow transactions, with four UsersTable WriteThrottleEvents in that minute.
The later attempt had already persisted all twelve posts; its exact failing
operation was not captured. The fixture now reports phases, paces transactions,
posts and session cleanup, and retries bounded 429/500/503 responses. Follow
retries reconcile the strong edge; posts reuse stable IDs. This does not prove
every 500 was throttling or change production error semantics. No production
runtime defect or capacity increase is claimed. Existing web CommonJS/large-chunk
and dependency engine warnings remain.

## Repeatable demo and commands

From the root, use Node with native fetch, restore dependencies and build shared
code. Neither the deployed tests nor demo require local AWS credentials:

```sh
npm ci
npm run build --workspace tweeter-shared
npm run build --workspace tweeter-server
npm test --workspace tweeter-server
npm run build --workspace tweeter-web
npm test --workspace tweeter-web -- --runInBand
npx tsc --project tweeter-web/tsconfig.integration.json --noEmit
TWEETER_API_URL=https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev npm run test:integration --workspace tweeter-web
TWEETER_API_URL=https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev TWEETER_DEMO_SCOPE=verification-20261130 npm run demo:setup
```

The Jest run needs a fresh scope; its default is random. It deliberately retains
only its scoped accounts/content. The demo reuses `@demo-<scope>-writer`, `reader`
and 26 members. It logs safe metadata and saves generated credentials in
`/tmp/tweeter-demo-<scope>.json` with mode 0600 before any server writes. Optional
`TWEETER_DEMO_STATE` selects another private local path;
`TWEETER_DEMO_PASSWORD` sets the initial password. Preserve that state to resume
or rerun; losing it requires a new scope, not resetting accounts. No password or
token belongs in Git, screenshots or PR comments.

The `verification-20261130` demo has 27 writer followers, twelve reader followees,
and twelve writer story/reader feed items. It checks complete relationship chains
with page size five, exact stored counts, and timeline pages. Setup never clears
tables, overwrites existing profiles, or backfills a reader who followed later.
Run it twice to check stable counts and post IDs. Expect several minutes on the
1-RCU/1-WCU development resources; this is not a load test or scalability claim.
Two complete consecutive runs succeeded on November 30 with unchanged counts
and twelve story/feed items; no additional posts or relationships were created.
Consistent partition queries also confirmed twelve feed rows for each of all
27 recipients (324 rows total), without continuation keys.

For an authorized future deployment, build the server and run
`python3 scripts/prepare-deployment.py --bucket <existing-artifact-bucket> --output-dir <temporary-directory>`.
It generates a deterministic fourteen-handler ZIP, packaged SAM JSON and hash
manifest without credentials or AWS calls. Use official AWS tooling to upload
the manifest's two keys, validate the packaged template and inspect/execute a
change set against the existing stack. Never submit the large source JSON inline.

## Owner browser checks — pending

Set ignored `tweeter-web/.env.local` to the verified `VITE_API_URL` and run
`npm run start --workspace tweeter-web`. Record the actual browser/version,
date and results here after testing. Use the private local demo state for its
writer/reader credentials, or create a fresh uniquely named account.

- [ ] Register with a valid small image; verify the real profile/photo and empty
  timelines. Select a file over 2 MiB and confirm an actionable error/loading cleanup.
- [ ] Test incorrect/correct login, selected-profile lookup and rapid navigation;
  old profile responses must not overwrite current counts/status.
- [ ] As writer, scroll 27 followers to the end without missing/duplicate users.
  As reader, scroll twelve followees, twelve feed items and the writer's twelve
  story items. Check links, dates, empty/end states and reload durability.
- [ ] Follow a fresh author, post as that author, reload the reader's feed and
  verify the new item. Confirm no pre-follow backfill; unfollow, then confirm old
  feed history stays and subsequent posts are excluded. Use separate accounts so
  the repeatable demo graph remains intact.
- [ ] Submit a post and check progress, cleared input and success/loading cleanup.
  Retry after a failed response with the retained intent/content; verify one item
  after reload. Do not clear sessionStorage during recovery.
- [ ] Log out; verify navigation/UI cleanup and that the revoked token cannot be
  reused. Log in again and verify stored content remains.

After these checks and owner attribution/code review, merge this topic PR only
with owner authorization. Then open the final `feature/persistence-integration`
to `main` PR for review. Do not self-merge or submit to Canvas.
