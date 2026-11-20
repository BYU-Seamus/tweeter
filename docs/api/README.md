# Deployed API documentation

Base URL: `https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev`

API Gateway documentation version **2026-11-16-final-api** is published to `dev`.
`tweeter-swagger.json` is the JSON Swagger 2.0 export from that stage with
`extensions=apigateway`, including the deployed Lambda proxy integrations. All
fourteen POST methods have descriptions and 200/400/500 response definitions.
The SAM template remains the deployment source; this file is the deployed export.

All requests use POST and `Content-Type: application/json`. Except login and
registration, include `authToken: { token: string, timestamp: number }` in the body.
User DTOs contain `firstName`, `lastName`, `alias`, `imageUrl` strings. Status DTOs
contain `post`, a user DTO in `user`, and a finite numeric `timestamp`.

| Path | Request fields besides authToken | Success payload besides `success: true` |
| --- | --- | --- |
| `/user/register` | `alias`, `password`, `firstName`, `lastName`, `imageStringBase64`, `imageFileExtension`; no token | `user`, `authToken` |
| `/user/login` | `alias`, `password`; no token | `user`, `authToken` |
| `/user/get` | `alias` | `user` DTO or null |
| `/user/logout` | None | None |
| `/follow/followers` | `userAlias`, positive integer `pageSize`, `lastUser` user DTO or null | `users` array, `hasMore` |
| `/follow/followees` | Same page fields | `users`, `hasMore` |
| `/follow/is-follower` | `user`, `selectedUser` user DTOs | `isFollower` boolean: whether user follows selectedUser |
| `/follow/follower-count` | `user` user DTO | `count` |
| `/follow/followee-count` | `user` user DTO | `count` |
| `/follow/follow` | `user` DTO to follow | `followerCount`, `followeeCount` |
| `/follow/unfollow` | `user` DTO to unfollow | `followerCount`, `followeeCount` |
| `/status/feed` | `userAlias`, positive integer `pageSize`, `lastItem` status DTO or null | `statuses` array, `hasMore` |
| `/status/story` | Same page fields | `statuses`, `hasMore` |
| `/status/post` | `newStatus` status DTO | None |

First-page cursors are null; subsequent cursors are the last returned item.
Follow lists omit the selected alias. Dummy feed/story lists intentionally remain
unfiltered by alias. Unknown cursors restart at the beginning. Follow status is
random and counts are integers from 1 to 10. Registration/login return the dummy
Allen Anderson session. Posts, relationships and logout are not persisted; tokens
are validated for shape, without real authentication. These are development APIs.

Invalid input returns 400 and `{ "success": false, "message": "..." }`.
Unexpected failures return 500 with `Internal server error`. Successful responses
return 200. Proxy responses include CORS, SAM supplies OPTIONS preflight, and
API Gateway's default error responses include CORS. There is no need for AWS
credentials in browser configuration or to run the deployed Jest suite.

To export a newer deployed version, use API Gateway's stage export with Swagger
and API Gateway extensions, or the GetExport API with `exportType: swagger`,
`accepts: application/json`, and `parameters: { extensions: apigateway }`.
Recheck all fourteen POST descriptions, integration definitions, and responses.

## Pending account/session contract (local source, November 18, 2026)

The deployed export and dummy behavior described above have not been updated by
this PR. Current source in `tweeter-server/template.json` adds persistent login,
registration/photos, logout revocation, and server-side sliding expiry. All other
routes validate stored sessions. Expected authentication/authorization/conflict
failures are 401/403/409 with JSON/CORS; malformed token DTOs remain 400. Feed
reads and post/is-follower actor aliases must match the session owner. Follow
and timeline results still used FakeData at the account/session PR boundary;
current relationship behavior is described below. See
[account/session documentation](../ACCOUNTS-AND-SESSIONS.md) for limits, error
messages, recovery behavior, and local verification. Regenerate the deployed
export only after the final persistence deployment.

## Pending persistent follow contract (local source, November 20, 2026)

All seven follow routes now use stored relationships/counts; endpoint shapes and
presenter signatures are unchanged. Page sizes are 1–100, and lastUser's alias
is the exact continuation position within the requested owner/direction, even
after the prior edge is removed. Public profiles are hydrated from stored users.
Followees/edge status/counts read consistently; follower lists use an eventually
consistent inverse index. Self-relationships return 400; missing accounts on
count/page/mutation operations return 404; duplicate/absent relationship changes
return 409. Mutations derive actors from sessions and return the target's fresh
follower and followee counts in the existing order. Only status results remain
dummy. See [PERSISTENT-FOLLOWS.md](../PERSISTENT-FOLLOWS.md) for failure/retry and
index-propagation limits. This source contract is not deployed; the Swagger
export above remains historical until the final persistence deployment.

## Pending persistent timeline contract (local source, November 20, 2026)

Status DTOs now include persisted `id`; later page requests must retain that ID
in lastItem. Page sizes are 1–100, equal timestamps are ordered by the full ID,
and reads use stored stories or the session owner's precomputed feed. Posting
requires `requestId` (16–100 letters/digits/underscore/hyphen) alongside newStatus.
The server chooses stored time/profile/identity, freezes verified followers,
and checkpoints fanout. Reuse the same requestId/content after ambiguous failure;
409 denotes a conflicting intent/audience, 503 pending capture/delivery or
synchronous limits, and success denotes completed delivery. Oversized/malformed
posts return 400, invalid sessions 401, forged authors/private feeds 403, and a
missing posting author 404. All server FakeData behavior is now removed. See
[PERSISTENT-TIMELINES.md](../PERSISTENT-TIMELINES.md) for partial visibility,
recovery limits, and actual verification. The client/shared/server contract must
be deployed together; the deployed Swagger export still describes the older API.
