# Deployed asynchronous API

The December 10 rollout enabled asynchronous acceptance without changing request
or response DTOs. Posting success means the story and versioned audience/outbox
are durable; independent workers deliver feeds through two SQS queues. See the
[rollout evidence](../ASYNC-VERIFICATION.md) and [protocol](../ASYNC-RUNTIME.md).

Base URL: `https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev`

API Gateway documentation version **2026-12-10-asynchronous-api** is published to
`dev`. `tweeter-swagger.json` is the December 10 Swagger 2.0 stage export with
`extensions=apigateway`, fourteen described POST operations, deployed Lambda
proxy integrations and persistent response definitions. The SAM template remains
the deployment source. The source documentation parts were already current;
publishing the new snapshot removed stale synchronous descriptions from the export.
Actual browser verification remains unavailable in this session.

All requests use POST and `Content-Type: application/json`. Except login and
registration, include `authToken: { token: string, timestamp: number }` in the
body. Tokens must identify an active stored session; client timestamps do not
control identity or expiry. Successful responses return 200 and `success: true`.
User DTOs contain only `firstName`, `lastName`, `alias`, `imageUrl` strings.
Status DTOs contain `post`, a user DTO in `user`, `timestamp`, and persisted `id`.

| Path | Request fields besides authToken | Success payload besides `success: true` |
| --- | --- | --- |
| `/user/register` | `alias`, `password`, `firstName`, `lastName`, `imageStringBase64`, `imageFileExtension`; no token | `user`, `authToken` |
| `/user/login` | `alias`, `password`; no token | `user`, `authToken` |
| `/user/get` | `alias` | `user` DTO or null |
| `/user/logout` | None | None |
| `/follow/followers` | `userAlias`, integer `pageSize` 1–100, `lastUser` user DTO or null | `users`, `hasMore` |
| `/follow/followees` | Same page fields | `users`, `hasMore` |
| `/follow/is-follower` | `user`, `selectedUser` user DTOs | `isFollower`: whether user follows selectedUser |
| `/follow/follower-count` | `user` user DTO | `count` |
| `/follow/followee-count` | `user` user DTO | `count` |
| `/follow/follow` | `user` DTO to follow | `followerCount`, `followeeCount` for the selected target |
| `/follow/unfollow` | `user` DTO to unfollow | Same counts |
| `/status/feed` | `userAlias`, integer `pageSize` 1–100, `lastItem` status DTO or null | `statuses`, `hasMore` |
| `/status/story` | Same page fields | `statuses`, `hasMore` |
| `/status/post` | `newStatus` status DTO, stable `requestId` | None |

First-page cursors are null. Continue with the last returned user/status DTO;
status continuation must retain its exact `id`. Relationships seek after the
last alias; timelines order descending by timestamp plus unique identity, including
equal timestamps. Unknown valid continuation positions seek after the position;
they do not restart. Pages are not snapshots. Follower lists use the eventually
consistent inverse index; followees, edges and stored counters read consistently.

Registration validates image signature/type and a 2-MiB decoded size limit,
conditionally creates an account with zero counts, and issues a session. Passwords
are salted bcrypt hashes server-side, limited to 72 UTF-8 bytes; aliases are at
most 100 bytes. Duplicate aliases return 409 with safe image compensation.
Committed accounts/photos survive later sign-in failure; retry login. Sessions
use unpredictable bearer tokens stored only as digests, with a default 30-minute
sliding inactivity timeout. Logout revokes the stored session. TTL only cleans up.
See [accounts/sessions](../ACCOUNTS-AND-SESSIONS.md) for exact limits and recovery.

Follow mutations derive the actor from the session and atomically update the edge
and both counters, the author's relationship version, and a retained membership
interval. They reject self, missing, duplicate and absent relationships.
A failed response may follow a successful write: refresh status/counts before
retrying. See [persistent follows](../PERSISTENT-FOLLOWS.md).

Stories and feeds are stored; feeds are private to the session owner. Post authors
and is-follower actors must match that owner. Posting chooses server time/profile/ID,
captures its history version/count in a constant-size journal and atomically
persists that journal, story and outbox under a readiness/version/count check.
HTTP acceptance never enumerates followers. Planning reads retained membership
at that version, saves immutable chunks and publishes the second queue; feed
workers checkpoint stable-key batches of at most 25 recipients.
A new follow gets future posts only; unfollow preserves earlier feed history.
`requestId` is 16–100 letters/digits/underscore/hyphen. Reuse the same ID/content
after an ambiguous failure. Enabled-mode success means durable acceptance;
delivery continues without a browser retry or live user session. Filtered stream
dispatch and a scheduled outbox sweep recover publication. Existing inline intents
retain their original recovery semantics. History mode accepts up to 10,000
followers; populated retained accounts need verified history before acceptance.
The client clears its pending intent only on successful acknowledgement. Historical
synchronous bounds and client storage limits are in
[persistent timelines](../PERSISTENT-TIMELINES.md).

| Status | Meaning |
| --- | --- |
| 400 | Malformed/oversized request, invalid cursor/page size or self-relationship |
| 401 | Invalid credentials, unknown/expired/revoked session |
| 403 | Forged actor/author or another account's private feed |
| 404 | Missing account on relationship operations or posting author |
| 409 | Duplicate alias, relationship conflict or conflicting posting intent/audience |
| 500 | Unexpected failure, masked as `Internal server error`; account-created/sign-in-failed is actionable |
| 503 | Audience needs migration, exceeds supported bounds, or legacy delivery remains pending; retry the same intent after resolving readiness/capacity |

Error bodies contain `success: false` and a safe `message`. Proxy responses and
API Gateway default errors include CORS; SAM supplies OPTIONS preflight. The
browser, deployed Jest and demo need no AWS credentials.

To refresh this export after an authorized deployment, publish the API Gateway
DocumentationVersion to the dev stage, then GetExport with `exportType: swagger`,
`accepts: application/json`, `parameters: { extensions: apigateway }`. Verify all
fourteen descriptions, proxy integrations, schema references and response codes.
