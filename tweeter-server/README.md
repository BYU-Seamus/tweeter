# Tweeter API

The [account/session implementation](../docs/ACCOUNTS-AND-SESSIONS.md) wires real
accounts, password hashing, profile photos, session expiry, and authorization to
the [storage foundation](../docs/PERSISTENCE-STORAGE.md). Relationships and
timelines still use temporary FakeData. These changes are locally verified and
have not been deployed. Follow DEVELOPMENT-HANDOFF.md for the current PR gate.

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

SAM uses the default AWS profile in us-east-1 and updates the existing `tweeter-users-dev` development stack. Review the change set before deployment. Lambda bundles include shared runtime dependencies without a separately maintained layer. The current source persists accounts/sessions and requires real session authorization; deployment is deferred to the final persistence verification PR.

Copy `tweeter-web/.env.example` to `tweeter-web/.env.local` and set VITE_API_URL to the stack's ApiUrl output. Restart Vite after changing it. Never put AWS credentials in frontend configuration.

User, follow and status operations use the API. All fourteen features have independent Lambda entry points.

## Server tests

From the repository root, build the shared package and run the TypeScript Jest suites:

```sh
npm run build --workspace tweeter-shared
npm test --workspace tweeter-server
```

Jest uses ts-jest with tsconfig.test.json and a Node environment. The handler suites use @typestrong/ts-mockito to stub UserService and FollowService and verify delegation, DTO conversion, validation, and error responses. Separate suites check account/session lifecycle and failure handling, authorization through real services/handlers, remaining dummy feature behavior, adapters, and domain serialization. These tests run locally without AWS credentials or a deployed API.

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

Start a page request with `lastUser: null`; use the last returned user's DTO as
the next cursor. Both lists omit `userAlias`, matching the previous local dummy
behavior. A cursor that is absent from FakeData restarts at the beginning, also
matching that behavior. Follow/unfollow return the selected user's follower count
first and followee count second in the client tuple, using one HTTP request.

FakeData returns random boolean follower status and random counts from 1 to 10.
Follow/unfollow do not persist relationships, so subsequent status/count requests
need not agree with earlier ones. Every operation validates and refreshes a stored
session. The is-follower actor must match that session; mismatches return 403.

Malformed bodies, tokens, users, page sizes, and cursors return HTTP 400 with
`{ success: false, message }`. Unexpected service failures return HTTP 500 with a
generic message. Expected authentication, authorization, and conflict failures return
401, 403, and 409 respectively. Successful responses return HTTP 200. Lambda responses include
CORS on success and errors; SAM supplies OPTIONS and gateway-error CORS responses.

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
| `/status/post` | `newStatus` (status DTO) | No additional fields |

Start with `lastItem: null`, then send the last returned status as the next
cursor. Both lists still return temporary FakeData statuses. Feed requests must
use the session owner's alias; story reads may target other aliases. Unknown cursors
restart at the beginning. Posting acknowledges the supplied status without
persisting it, so a successful post does not insert an item into subsequent
feed/story pages. All three operations require active stored sessions; feed reads
and post authors must match the session owner.

All fourteen client service operations now call ServerFacade and
ClientCommunicator; no client source uses FakeData or artificial service delays.
The SAM template documents all fourteen POST routes and their separate Lambda
proxy integrations. Feed/story/post handler tests cover reconstructed nested
objects and cursors, empty final pages, base64 requests, invalid input and masked
service errors. Client tests cover service forwarding, JSON transport, domain
rehydration, generated segments and HTTP errors.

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
