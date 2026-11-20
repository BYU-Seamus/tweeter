# Persistent storage foundation

Status: storage adapters merged in PR #12; accounts/session wiring is implemented
locally on `feature/accounts-and-sessions` (November 18, 2026). See
[ACCOUNTS-AND-SESSIONS.md](ACCOUNTS-AND-SESSIONS.md) for the current runtime,
verification, and failure behavior. [Persistent follows](PERSISTENT-FOLLOWS.md)
are now wired locally (November 20); only status data still use FakeData.
**No persistence changes have been deployed or live-tested against AWS.** The
owner reports existing authentication on this machine; verify identity/resources
before eligible live checks. See DEVELOPMENT-HANDOFF.md for the current PR gate.

## Boundaries

`src/dao` in tweeter-server defines database-agnostic interfaces and server-only
records. `src/dao/aws` adapts those contracts to DynamoDB and S3. Services
receive DAOFactory; only the Lambda composition layer selects AwsDAOFactory.
No service constructs a concrete DAO. The account/session PR wires the AWS
factory at the Lambda composition root; the storage foundation itself did not
switch runtime behavior.

The concrete factory caches SDK clients per region and reuses its DAO instances.
It makes no network requests at construction or import. Configuration comes from
SAM environment variables: USERS_TABLE, SESSIONS_TABLE, FOLLOWS_TABLE,
FOLLOWER_INDEX, STORIES_TABLE, FEEDS_TABLE, PROFILE_BUCKET, and AWS_REGION (provided
by Lambda). Missing values fail explicitly. No credentials or fallback table names
are embedded in source; tests inject mocked clients and need no AWS setup.

## Access patterns and storage

| Resource | Key | Access patterns |
| --- | --- | --- |
| UsersTable | alias | Unique conditional create; strongly consistent profile/credential/count lookup |
| SessionsTable | tokenDigest | Conditional create; consistent lookup; conditional activity refresh; delete |
| FollowsTable | followerAlias / followeeAlias | Edge lookup; followees by follower; transactional edge/counter changes |
| FolloweeIndex | followeeAlias / followerAlias | Followers by followee, eventually consistent |
| StoriesTable | ownerAlias / statusKey | Conditional status writes; newest-first author pages |
| FeedsTable | ownerAlias / statusKey | Idempotent delivery; newest-first recipient pages |
| ProfileImageBucket | image/server-generated UUID.extension | Upload image; public GET; compensating delete |

UserRecord contains a public profile plus passwordHash and both counters. Only
its profile belongs in a public User DTO. SessionRecord contains a token digest,
owner alias, lastActivity and expiresAt in milliseconds. The adapter writes a
separate TTL in seconds. It never validates authorization by relying on TTL
cleanup; AuthorizationService now checks expiry explicitly in the account/session
PR.
Refresh requires a present, unexpired row and cannot lower activity or expiry.
A conditional failure can reflect a newer refresh; a strongly consistent reread
distinguishes that from deletion/expiration without recreating the session.

Follow/unfollow uses one transaction covering the edge and both user counts.
Conditions prevent duplicate/missing edges, nonexistent users, and negative
counts. Both query directions use key conditions rather than scans. Followee
queries use strong consistency; follower queries must tolerate inverse-index
propagation. FollowService now derives actors from sessions, rejects self-relationships and
missing accounts, and hydrates ordered public profiles. The relationship DAO
also accepts a domain afterAlias continuation; only the adapter derives keys.
See PERSISTENT-FOLLOWS.md for consistency, pagination and failure semantics.

StoredStatus IDs have the form `0000000000001000#unique-suffix`: a 16-digit
zero-padded millisecond timestamp plus a random suffix (the service will generate
UUIDs). An ID's timestamp is immutable. The same ID is the complete sort key,
which distinguishes posts sharing a timestamp. Story retries allow identical
content but reject a changed record at the same key. Timeline records store a
snapshot of the status and public author profile; there is no profile-edit flow
in the current application.

Pages have a maximum size of 100 and opaque base64url cursors containing scope and
the exact evaluated key. Adapters reject malformed keys, extra fields, mismatched
owners and wrong list directions. Cursors are continuation positions, not
credentials; services must authorize requests independently. A non-null cursor
means another query can continue, which can return an empty terminal page.
Adapting these cursors/IDs into shared API contracts is part of the timeline PR.

Feed delivery removes duplicate recipients, chunks writes at 25, and retries only
unprocessed rows with bounded exponential backoff and jitter (six attempts per
batch). Repeating the same status uses the same recipient/status keys. Exhaustion
or an SDK error throws; callers must preserve the original status identity for
retry. Fanout orchestration and durable recovery after a partially completed post
remain work for the timeline PR. These adapters alone do not make a multi-batch
post atomic. No queue or scale/performance claim is made.

## Images, IAM and resource lifecycle

The image adapter accepts PNG, JPEG, GIF and WebP, checks the content signature
against the declared MIME type, and rejects empty or over-2-MiB images before
sending an upload. This is a signature check, not full image decoding. The
registration handler now additionally bounds encoded image size before validation
and decoding in the account/session PR. User filenames are not used as S3 keys.
The adapter returns a display URL and cleanup key so failed registration can remove its own
upload. Arbitrary-prefix cleanup is rejected.

S3 uses bucket-owner-enforced ownership and no ACLs. A bucket policy grants public
GET only for `image/*` (profile photos); public ACLs remain blocked and all writes
require the registration role. Insecure transport is denied. Account-level public
access controls may still prevent image reads; inspect that on the configured
device before deployment. Both S3 and DynamoDB use encryption at rest.

SAM provisions five tables and one GSI at 1 RCU/1 WCU each (6 of each total, plus
any preexisting resources elsewhere in the account). Autoscaling is not enabled.
Tables and the image bucket use Retain for deletion/replacement. There is no
reset/delete script. Policies grant only the storage operations needed by each
feature Lambda; register alone can upload/delete profile images. The account/session
runtime switch was reviewed separately; relationship wiring now has its own PR
and timeline wiring follows later. No table or bucket names are hard-coded.

The larger SAM template exceeds CloudFormation's inline 51,200-byte limit. On a
configured device, use SAM's packaged deployment path with its artifact bucket;
do not submit the source JSON inline. Review the change set before deploying to
the existing stack and check retained resources before any replacement.

## Local verification and deferred checks

Run from the repository root:

```sh
npm run build --workspace tweeter-shared
npm run build --workspace tweeter-server
npm test --workspace tweeter-server
npm run build --workspace tweeter-web
npm test --workspace tweeter-web -- --runInBand
cfn-lint tweeter-server/template.json
```

November 18 local results: **148 server tests in 11 suites** (including 38 new
adapter cases), **67 web tests in 8 suites**, and all three builds pass. Existing
web CommonJS/large-chunk warnings remain. An independent Node 22 factory bundle
also compiles and imports without AWS configuration. cfn-lint 1.60.1 reports no
findings. SAM CLI 1.173.0 validation and local build pass for all fourteen
functions. SAM reports nonfatal failures writing its optional metadata under the
read-only home directory; build artifacts were written to `/tmp`. Its missing
package.json notices are expected because esbuild has already bundled dependencies.
Tests use Jest and @typestrong/ts-mockito; they check generated requests,
conditional failures, cursor isolation, and retry behavior, not live AWS semantics.

Deferred until a configured device: real DynamoDB condition/transaction/index
behavior, IAM enforcement, TTL setup, S3 upload/public URL/cleanup, account-level
public access controls, CloudFormation change-set validation, deployment, and
actual-client/live API verification. Existing deployed suites still expect dummy
data and must be replaced before the final persistent deployment. Historical API
verification in other documents is not evidence for these new adapters.

Temporary tooling for this session: `/tmp/tweeter-storage-lint/bin/cfn-lint`
(1.60.1) and `/tmp/tweeter-storage-sam/bin/sam` (1.173.0, separate environment
because SAM pins an older cfn-lint). SAM artifacts are in
`/tmp/tweeter-storage-sam-build`. These may disappear between sessions. Local
SAM commands used `SAM_CLI_TELEMETRY=0` and `AWS_EC2_METADATA_DISABLED=true`;
no AWS credentials were configured and no deployment was attempted.
