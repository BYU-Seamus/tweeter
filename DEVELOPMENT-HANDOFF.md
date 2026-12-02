# Tweeter development handoff

Updated November 30, 2026 (America/Denver). Read the owner-approved
`docs/PERSISTENCE-PLAN.md`, `docs/PERSISTENCE-VERIFICATION.md`, persistence storage,
accounts/sessions, follows and timelines documents, and `AI-ATTRIBUTION.md`.

## Current review gate

- Repository: https://github.com/BYU-Seamus/tweeter
- PR #15 is merged (November 30, 2026 UTC); integration is `5e755e1`.
  The owner's attribution reviews through that merge are preserved verbatim.
- Current topic: `fix/m4a-navigation-session-aliases`, created from the clean
  `feature/persistence-integration` commit `af0caae` at the owner's direction.
  It fixes feed/story navigation, expired-session recovery, and route-safe alias
  validation. The owner requested a review PR targeting
  `feature/persistence-integration`; no base-branch push or merge is authorized.
- The persistent runtime is deployed and automated verification passed. Browser
  checks remain pending because computer-use inventory has no enabled browser.
  Exact owner checks are in `docs/PERSISTENCE-VERIFICATION.md`; full verification
  remains incomplete until those results are recorded.
- Do not merge this topic, open the final main PR, or start unrelated implementation.
  After this review/checklist and merge, the only planned PR remaining is
  `feature/persistence-integration` → `main`, then stop for review.
- Preserve local `main` at `e345f73` and `origin/main` at `93858b1`; they differ.
  This work did not move either ref. Never reset, force-push, or submit to Canvas.
  Older PRs #1/#2 are abandoned; #3–#11 belong to the previous integration.

## Restart procedure

1. Inspect `git status --short --branch`; preserve local changes and read any
   applicable AGENTS.md. Do not reset, clean or overwrite work.
2. Fetch origin and inspect this PR's actual reviews/comments with `gh`. If it is
   open, address requested revisions and record owner browser results, then stop.
   A new session is not permission to merge or bypass that review gate.
3. Restore dependencies using `npm ci` and build `tweeter-shared` before checks.
   Temporary tools/caches and private demo state are machine-local, not portable.
4. Never stack a later topic branch on this branch. Follow the plan's fresh-branch
   workflow and owner review gates.

## Implemented behavior to preserve

The merged foundation/accounts/follows/timelines PRs deliver DAO/Adapter contracts
and an Abstract Factory; services depend on abstractions, and Lambda composition
selects the reusable AWS factory. Presenter signatures and domain/DTO separation
remain intact. No server service uses FakeData.

Accounts have conditional alias uniqueness, bcryptjs cost 12, validated 2-MiB
photos with compensating cleanup, public profiles and zero initial counts.
Passwords are limited to 72 UTF-8 bytes. Tokens are random, stored as SHA-256
digests, with conditional sliding inactivity expiry and logout deletion. Default
expiry is thirty minutes; TTL is cleanup, never authorization. Every authenticated
route validates a stored session. Private feeds, post authors and is-follower
actors must match its owner; client timestamps do not control identity or expiry.
Session authorization is not transactionally coupled to feature writes: an already
authorized operation may finish after logout.

Relationships and both counters change atomically; self, missing, duplicate and
absent mutations fail explicitly. Lists page exact aliases and hydrate public
profiles. Follower GSI reads can lag strong edge/count/followee reads. Pages are
not snapshots. Failed responses can follow committed writes: reconcile status
and counts before retrying, without speculative undo.

Stories and feeds page newest-first using exact stored IDs, including ties.
Posting requires a stable requestId; the client preserves pending IDs/content
in sessionStorage across reloads and retains them on failure. The server freezes
a complete audience using strong edge reads plus a version/count transaction,
creates story and journal atomically, writes batches of at most 25 recipients,
and checkpoints monotonic progress. Retries use saved audience/identity. New
follows get future posts only; unfollow preserves old feed history. Feed reads
never aggregate stories.

This is bounded synchronous delivery: 1,000 recipients, 2,000 candidates,
40 capture pages, 300,000-byte journal, 10,000-byte post, 20-second application
budget and 30-second posting Lambda. Partial results may be visible after error;
success means completed fanout. A caller must retry the same author/requestId.
There is no background recovery worker. SessionStorage loss may require explicit
journal recovery. Queues and large-scale performance remain deferred.

## Deployed AWS state

The owner authorized AWS on this device November 20; the approved plan authorizes
this final development deployment. Use existing authentication and official AWS
MCP tools. Never copy/create credentials or dump tokens/passwords.

November 30 identity and resource checks confirmed account `697589240884`, region
`us-east-1`, existing stack `tweeter-users-dev`. Reviewed packaged change set
`persistent-runtime-20261130` completed `UPDATE_COMPLETE` with 52 resources,
without existing-resource replacement. API URL is unchanged:
`https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev`.

Five tables and the inverse index are ACTIVE, each at 1 RCU/1 WCU (six of each
aggregate). Session TTL is enabled on `ttl`; tables and image bucket are retained.
The bucket permits public GET only under `image/`, blocks/ignores ACLs, disables
ACL ownership and encrypts new objects with AES256. No account-wide restriction
was weakened. No unrelated resource cleanup or capacity increase occurred.
Physical names, artifact hashes, validation and scoped live evidence are in
`docs/PERSISTENCE-VERIFICATION.md`. No configured CloudTrail trail was found;
durable audit retention is not verified.

The new credential-free deployment packager is `scripts/prepare-deployment.py`.
Build first; it produces a deterministic fourteen-handler ZIP, packaged SAM JSON
and hash manifest for official AWS uploads/change-set review. The large template
must use S3, not an inline request. Reuse the existing stack/artifact bucket.
Never repeat a deployment merely to reproduce already-passing checks.

## Verification and local continuation

- All shared/server/web production builds passed.
- Server: **334 tests / 17 suites**. Web: **83 tests / nine suites**.
- New real deployed suites: **29 tests / two suites**, no mocks, using scoped
  real accounts and actual client services/facade plus HTTP/CORS on fourteen routes.
- Live probes confirmed refresh/expiry before TTL cleanup, logout nonresurrection,
  public image reads, denied anonymous writes/out-of-prefix reads, compensating
  duplicate-image cleanup, exact equal-time pages and saved 25-of-27 fanout recovery.
  Probe writes/deletes touched only explicitly scoped records. IAM negative checks
  were simulations, while application calls exercised actual positive permissions.
- Repeatable demo: `npm run demo:setup` with TWEETER_API_URL and a scope. Scope
  `verification-20261130` contains 27 writer followers, twelve reader followees,
  twelve story/feed items and 324 total feed rows across 27 recipients.
  Credentials are only in private mode-0600 `/tmp/tweeter-demo-<scope>.json`.
  Preserve that state for reruns; use a new scope if it is lost. Early masked
  500s and the fixture's bounded pacing/reconciliation are documented accurately.
- API documentation version `2026-11-30-persistent-api` is published to dev and
  exported to `docs/api/tweeter-swagger.json`. The sequence source/PDF now show
  authorization, factory/DAOs, frozen audience and durable delivery progress.
- cfn-lint 1.60.1: zero findings; SAM 1.173.0 builds fourteen functions. Scoped
  offline managed Guard: **13 pass / 14 skip / five fail**, unchanged baseline,
  not a compliance pass. Existing web/dependency warnings remain.
- Browser checks remain pending. Preserve the owner's November 17 notes verbatim
  in `docs/VERIFICATION.md`; they describe the older dummy deployment.

Commands and the exact pending browser checklist are in the new verification
record. On this machine, ignored `tweeter-web/.env.local` should point VITE_API_URL
to the verified URL above; restart Vite/rebuild after changing it. Never put AWS
credentials in frontend settings. Deployed Jest generates fresh unique scopes;
demo setup reuses its saved scope/password and stable posting IDs. No table resets
or unrelated data deletion. Temporary uvx caches are disposable (`/tmp/tweeter-uv-cache`,
`/tmp/tweeter-sam-cache`, `/tmp/tweeter-guard-cache`, `/tmp/tweeter-pdf-cache`).

## Attribution and review rules

One PR at a time targeting `feature/persistence-integration`; use `gh`. Stop for
owner review; no self-merge, force-push, rewritten pushed history or submission.
Use actual-date meaningful conventional commits. Every created/modified TypeScript
file starts `// AI-assisted: see AI-ATTRIBUTION.md`. Every commit appends an entry
listing every affected file including attribution itself, Tool: OpenAI Codex,
a concrete Task and Review: TODO. Preserve completed owner reviews verbatim.
Use Jest/ts-mockito and real domain objects for serialization. No subagents unless
asked. Update this handoff with review state and evidence in every PR.

`python3 scripts/package-source.py` regenerates the ignored source ZIP/manifest
from versioned files; stage new files first. Exclude local settings/secrets and
output artifacts. Editable diagram/rendering instructions are in `docs/diagrams/`.
Regenerate deliverables after final source changes; no submission is authorized.
