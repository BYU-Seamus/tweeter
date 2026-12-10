# Scoped 10,000-follower fixture

This fixture creates 10,001 real accounts: one author and 10,000 followers. It uses
the actual public API, including registration and authenticated follow transactions.
The deployed writers own password hashing, profile uploads, directional edges,
stored counts, relationship versions and half-open audience membership intervals.
There is no separate synthetic storage format, table reset or bulk overwrite.

The default count satisfies the [4B fixture requirement](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4b/milestone-4b.md).
A smaller explicit count supports functional smoke tests; it is not 10k evidence.
The existing 28-account demo remains available separately.

## Prerequisites and command

Do not run against the old deployed writers. First follow the writer cutover in
[ASYNC-RUNTIME.md](ASYNC-RUNTIME.md): inspect identity/stack/code, deploy all history
writers with old invocations drained, and handle retained audiences before enabling
async posting. New accounts created by the updated writers are history-ready; this
script needs no legacy backfill. `TWEETER_HISTORY_WRITERS_READY=true` records the
operator's verified prerequisite; it does not inspect or prove a deployment.

Use Node 22+, install dependencies and build tweeter-shared. The command needs the
API URL, not local AWS credentials. Select a unique scope and preserve its private
state file. For example, after the prerequisite is verified:

```sh
npm run build --workspace tweeter-shared
npm run fixture:setup -- --help
TWEETER_API_URL=https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev \
TWEETER_HISTORY_WRITERS_READY=true TWEETER_LOAD_SCOPE=passoff-20261210 \
npm run fixture:setup
```

Default aliases are `@load-<scope>-author` and
`@load-<scope>-member-00000` through `member-09999`. Each account uses a real
uploaded one-pixel PNG. Generated credentials are saved **before the first remote
write** in mode-0600 `/tmp/tweeter-load-<scope>.json`; tokens are never saved.
`TWEETER_LOAD_STATE` can select another private path outside the checkout.
Do not put credentials in Git, frontend configuration, logs or queue payloads.
Losing state requires a new scope; the command does not recover or replace passwords.

## Resumption, pacing and verification

Rerun the exact command with the same API/scope/count/state to resume. Optional
`TWEETER_LOAD_MAX_MEMBERS=100` bounds the number of additional followers per
invocation. Partial runs print `graphVerified:false`; only full verification marks
completion. `TWEETER_LOAD_FOLLOWERS` defaults to 10000, accepts 1–10000, and cannot
change for existing state. The state checkpoint advances only after the account,
edge, exact member count and session cleanup succeed. A crash between a remote
write and the checkpoint safely repeats the login/strong-edge check. Ambiguous
registration/follow responses reconcile before another mutation; a foreign alias
collision fails without changing its profile or credentials.

One runner holds `<state>.lock` with its PID. Normal exit removes it. After an
unclean termination, check that PID is no longer running before removing the stale
lock. Never run two seeders against the same scope or share a state file.

Requests default to sequential setup and a 1000ms pause. After reviewing temporary
capacity and the account Lambda quota, `TWEETER_LOAD_CONCURRENCY=4` enables at most
four member operations at once. Up to eight is available only with
`TWEETER_LOAD_QUEUES_DRAINED=true` after verifying both work queues/DLQs are empty;
do not post load statuses concurrently with that setup under the quota of ten.
`TWEETER_LOAD_RETRY_DELAY_MS` defaults to 5000; shorter delays (at least 100ms)
are for reviewed higher-capacity setup, with the same 90-second retry budget.
Batches settle before the
command reports failure, and only the contiguous successful prefix is checkpointed;
later completed siblings reconcile on resumption. Follow version conflicts are
retried after checking the strong edge, within the same bounded retry budget.
Individual requests time
out after 40 seconds. Transient HTTP 429/500/503, network and timeout failures retry
within a 90-second operation budget; terminal authorization/validation/conflict
errors fail. A single in-flight request may finish after that retry budget.
`TWEETER_LOAD_PAUSE_MS` can change pacing after capacity review. On the default
1-WCU tables this full API setup can take many hours and may stop on throttling;
resume it rather than resetting anything. During the later rollout PR, review
bounded temporary users/follows/stories capacity, restore it after setup, and
respect the <=100 provisioned feed-WCU performance constraint. This command never
changes capacity, deploys, enables async posting or posts load-test statuses.

On completion the command checks the author's stored follower count equals the
target and followee count is zero, and traverses **every** follower page, comparing
the complete ordered alias list against every expected recipient. Missing index
entries can converge for up to 120 seconds; repeated/out-of-order aliases, empty
continuing pages, foreign followers and inconsistent counts fail. Every member's
followee count is checked when seeded. A completed rerun verifies the full author
graph again without blindly repeating mutations. Use a separate scope for graph
mutation tests; do not add unrelated follows to this fixture.

## Tests and limits

```sh
npm run test:fixtures --workspace tweeter-web
npm test --workspace tweeter-web -- --runInBand
npx tsc --project tweeter-web/tsconfig.integration.json --noEmit
TWEETER_API_URL=<verified-api-url> npm run test:integration --workspace tweeter-web
```

Offline fixture tests cover the full synthetic 10k graph and repeated setup,
lost acknowledgements, interrupted checkpoints, alias collisions, private state
and invalid full-page enumeration. They are not live account/history evidence.
The presenter integration test mocks only its view and calls the real deployed
API after logging in. `Successfully Posted!` means durable acceptance; the live
feed tests wait for every scoped recipient and retain exact IDs/DTO assertions.
Polling helpers enforce functional convergence, not a latency result.

The rollout PR must run this fixture against the verified history writers,
inspect actual version/count/readiness and intervals, then measure a unique post's
acknowledgement, every recipient's delivered row and feed-page latency. Keep the
complete deterministic recipient set from this scope; a global table-count delta
or one sampled feed cannot establish all-recipient delivery. Warm/drain/repeat
with bounded provisioned capacity per the [performance guidance](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4b/performance-test.md).
No live 10k fixture, deployment or performance result is claimed by this source PR.

## Development fixture verified December 10

Scope `async-20261210` completed at 22:31:29.982 UTC: 10,000 real follower
accounts plus the author, every follower page equal to the expected ordered set,
author counts 10,000 followers / zero followees, relationship version 10,000 and
history readiness true. See [ASYNC-VERIFICATION.md](ASYNC-VERIFICATION.md) for
measurement conditions and results. The resumable credentials remain private in
`/tmp/tweeter-load-async-20261210.json`; preserve this state to reuse the fixture.
