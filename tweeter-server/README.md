# Tweeter API

The current source adds the complete gated asynchronous runtime: fourteen API
functions plus four queue/dispatch/recovery workers. **It is not deployed yet.**
Read [the async rollout runbook](../docs/ASYNC-RUNTIME.md) before deploying: the
initial history-writer cutover and retained-audience backfill precede enabling
AsyncPostingEnabled. Use reviewed S3-packaged change sets for this large template.
The deterministic packager now discovers all eighteen declared handlers.

The [account/session implementation](../docs/ACCOUNTS-AND-SESSIONS.md) wires real
accounts, password hashing, profile photos, session expiry, and authorization to
the [storage foundation](../docs/PERSISTENCE-STORAGE.md).
[Persistent follows](../docs/PERSISTENT-FOLLOWS.md) now store relationships,
counts and list pages. [Persistent timelines](../docs/PERSISTENT-TIMELINES.md)
now store stories and precomputed feeds with resumable posting intents. The
integrated runtime was deployed November 30, 2026. Current live results and the
pending browser checklist are in [persistence verification](../docs/PERSISTENCE-VERIFICATION.md).
Follow DEVELOPMENT-HANDOFF.md for the current PR gate.

Build shared code, then server bundles from the repository root:

```sh
npm ci
npm run build --workspace tweeter-shared
npm run build --workspace tweeter-server
cd tweeter-server
sam validate --lint --template-file template.json
sam build --template-file template.json
sam deploy --template-file .aws-sam/build/template.yaml --config-file "$PWD/samconfig.toml"
```

SAM uses the default AWS profile in us-east-1 and updates the existing `tweeter-users-dev` development stack. Review the change set before deployment. Lambda bundles include shared runtime dependencies without a separately maintained layer. The current source persists accounts/sessions/relationships and requires real session authorization; the integrated runtime is deployed, with current evidence linked above.

Copy `tweeter-web/.env.example` to `tweeter-web/.env.local` and set VITE_API_URL to the stack's ApiUrl output. Restart Vite after changing it. Never put AWS credentials in frontend configuration.

User, follow and status operations use the API. All fourteen features have independent Lambda entry points.

## Server tests

From the repository root, build the shared package and run the TypeScript Jest suites:

```sh
npm run build --workspace tweeter-shared
npm test --workspace tweeter-server
```

Jest uses ts-jest with tsconfig.test.json and a Node environment. The handler suites use @typestrong/ts-mockito to stub UserService and FollowService and verify delegation, DTO conversion, validation, and error responses. Separate suites check account/session lifecycle and failure handling, authorization through real services/handlers, relationship/timeline pagination, durable fanout recovery through handlers/services/adapters, and domain serialization. These tests run locally without AWS credentials or a deployed API.

The production build still compiles only src; it does not emit or bundle test files. Run `npm run build --workspace tweeter-server` separately to verify production compilation and Lambda bundling.

## Follow endpoints

Each route uses POST with `Content-Type: application/json`. Requests include
`authToken: { token: string, timestamp: number }` in the JSON body. User DTOs have
`firstName`, `lastName`, `alias`, and `imageUrl` string fields. The embedded Swagger
in `template.json` documents request/response schemas and the seven independent
Lambda proxy integrations.

| Path | Additional request fields | Success fields (along with `success: true`) |
| --- | --- | --- |
| `/follow/followers` | `userAlias`, positive integer `pageSize`, `lastUser` (user DTO or null) | `users` (user DTO array), `hasMore` |
| `/follow/followees` | Same page fields | `users`, `hasMore` |
| `/follow/is-follower` | `user`, `selectedUser` (user DTOs) | `isFollower` (whether user follows selectedUser) |
| `/follow/follower-count` | `user` (user DTO) | `count` |
| `/follow/followee-count` | `user` (user DTO) | `count` |
| `/follow/follow` | `user` (user DTO to follow) | `followerCount`, `followeeCount` |
| `/follow/unfollow` | `user` (user DTO to unfollow) | `followerCount`, `followeeCount` |

Start with `lastUser: null`; continue after the last returned user's alias.
Only aliases determine the continuation position, and the prior edge/profile
need not still exist. Requested page sizes are 1–100; empty lists are valid. Pages hydrate stored public
profiles in alias order. An unknown continuation alias seeks after that alias
instead of restarting. Followee reads are strongly consistent; follower lists
use the inverse index and can lag stored counts/status during propagation.

Every operation validates and refreshes a stored session. Follow/unfollow use its
owner as the actor, reject self-relationships, and atomically update the edge and
both stored counts. The returned tuple is the selected user's follower count
then followee count. Count reads include zero; is-follower reads a real directional
edge and requires its submitted actor to match the session. No follow operation
uses FakeData. A failed response after a committed mutation does not undo it;
refresh status/counts before retrying.

Malformed inputs/self-relationships return 400, invalid sessions 401, forged
is-follower actors 403, missing count/page/mutation accounts 404, and duplicate/
absent relationship changes 409. Unexpected failures return a masked 500.
Success is 200; JSON/CORS remains present on every proxy response. SAM supplies
OPTIONS and gateway-error CORS. Full details and current verification:
[Persistent follows](../docs/PERSISTENT-FOLLOWS.md).

## Follow API validation (November 16, 2026)

- Shared, server and web builds pass. Jest: 72 server tests and 38 web tests pass.
- cfn-lint 1.60.1 reports zero errors, warnings or informational findings on
  `template.json`; SAM CLI 1.172.1 builds all eleven function bundles.
- CloudFormation created the update change set successfully. `DescribeEvents`
  reported successful change-set creation with no validation error events.
- cfn-guard 3.2.2 with AWS managed Lambda, REST API Gateway and IAM rules:
  the untransformed SAM template skips all 32 rules. Against the processed
  change-set template, 13 rules pass, 15 skip, and four fail. The failed rules
  flag missing reserved concurrency, dead-letter queues, VPC configuration on
  all eleven functions, and access logging on the API stage. These match the
  existing development configuration. This is **not a compliance pass**.
  DLQs apply to asynchronous failure delivery; these handlers are invoked
  synchronously. No private network or persistent datastore is needed for
  FakeData. Concurrency limits and API access logging remain operational
  improvements outside this feature. Lambda invocation permissions pass the
  managed public-access and wildcard-principal checks.
- CloudTrail has no configured trail. Durable audit retention was not verified;
  standard management-event history is not equivalent to a retained trail.
- Deployment finished `UPDATE_COMPLETE` on the existing `tweeter-users-dev`
  stack with the same API base URL. All seven follow Lambda invocations and
  API Gateway test invocations returned successful HTTP 200 responses. Public
  calls initially returned 403 just after deployment, then succeeded without
  further infrastructure changes; verify the public stage after stack completion.
- A temporary runner using the real client services/facade/communicator passed
  every follow operation, two complete 21-user page chains (five pages each),
  empty terminal pages, alias omission, DTO reconstruction, dummy counts/status,
  malformed-JSON and missing-token 400s, invalid page size, CORS and OPTIONS on
  all seven routes. Existing user registration, login, lookup and logout passed.
  This smoke runner does not replace the separately scheduled deployed Jest suite.
- Browser inventory contains no available browsers; UI smoke testing remains
  pending. Existing web builds still emit CommonJS compatibility and large-chunk
  warnings.

The temporary tool installs are under `/tmp/tweeter-tools`: `venv` holds SAM,
`lint-venv` holds the independently pinned cfn-lint version (SAM requires an older
internal dependency), and `guard-rules` holds AWS managed rules. They may disappear
between sessions. They are not project dependencies or submission files.

## Status endpoints

Status operations follow the same POST, JSON-body token and HTTP/CORS
conventions described above. A status DTO contains `post` (nonblank string),
`user` (user DTO) and `timestamp` (finite number, including zero). The complete
status DTO is used as the cursor; generated post segments and private domain
fields do not travel over the network. The client reconstructs Status and User
objects, including formatted dates, parsed links, mentions and newline segments.

| Path | Additional request fields | Success fields (along with `success: true`) |
| --- | --- | --- |
| `/status/feed` | `userAlias`, positive integer `pageSize`, `lastItem` (status DTO or null) | `statuses` (status DTO array), `hasMore` |
| `/status/story` | Same page fields | `statuses`, `hasMore` |
| `/status/post` | `newStatus` (status DTO), stable `requestId` | No additional fields |

Start with `lastItem: null`; subsequent DTOs include the returned status `id`,
which distinguishes equal-time posts. Page sizes are 1–100. Story reads query the
requested author; feed reads query only the authenticated recipient's stored,
precomputed feed. New accounts have empty timelines. No server service uses
FakeData.

Posting requires a stable `requestId` alongside `newStatus`. The server supplies
time, identity and the stored author profile, atomically freezes a verified
follower audience with a story/journal record, then delivers and checkpoints
idempotent batches of at most 25. The client preserves pending request IDs across
tab reloads. Retry the same ID/content after an uncertain response; success means
all saved recipients were delivered. Later follows do not get old posts, and
unfollow does not remove delivered posts. Delivery is not atomic across feeds.

Read [PERSISTENT-TIMELINES.md](../docs/PERSISTENT-TIMELINES.md) for error contracts,
version checks, synchronous limits, recovery triggers and client-ID retention
limitations. The coordinated source changes remain undeployed.

## Status API validation (November 16, 2026, America/Denver)

- Shared, server and web production builds pass. Jest passes **110 server tests
  in seven suites** and **67 web tests in eight suites**, including the merged
  stale-profile response regressions.
- cfn-lint 1.60.1 reports zero findings; SAM CLI 1.172.1 builds all fourteen
  bundles. The source template is 42,179 bytes, within the inline template limit.
- CloudFormation change-set creation succeeds and `DescribeEvents` reports no
  validation errors. The processed change set adds three status functions and
  updates the existing API/functions without replacement; only the old API
  deployment snapshot is replaced.
- Managed Guard results on the processed template remain **13 pass, 15 skip,
  four fail**. The same reserved-concurrency, DLQ, VPC and stage access-logging
  findings described above now cover fourteen functions and the existing stage.
  This is not a compliance pass. No CloudTrail trail is configured, so durable
  audit retention remains unavailable.
- Browser inventory still contains no available browsers. The separately
  scheduled deployed Jest integration suite, final browser verification and
  exported documentation remain pending.

- The status update finished `UPDATE_COMPLETE` on the existing stack with the same
  base URL. Direct Lambda and API Gateway tests passed for feed, story and post.
  The public stage initially returned 403 just after deployment, then passed
  without further infrastructure changes.
- The actual-client smoke runner verified **44 expected statuses across seven
  pages** for each list, empty final pages, timestamp zero, nested Status/User
  methods, formatted dates and segments, successful nonpersistent posting,
  malformed JSON/missing-token validation, blank-post rejection, success/error
  CORS and OPTIONS for all three routes. The existing user/follow live runner
  also passed again after the status update. These are temporary smoke checks,
  separate from the scheduled deployed Jest integration suite.

Current account/session verification and failure semantics are recorded in
[ACCOUNTS-AND-SESSIONS.md](../docs/ACCOUNTS-AND-SESSIONS.md). The November 16
validation sections above are historical deployment records.

The follow validation section dated November 16 describes the previous dummy
deployment. The persistent follow implementation was locally verified November 20
and deployed November 30; see the current verification linked above.

Current timeline verification and read-only AWS stack checks are recorded in
[PERSISTENT-TIMELINES.md](../docs/PERSISTENT-TIMELINES.md). Historical dummy
deployment results above do not verify the new persistent runtime.
