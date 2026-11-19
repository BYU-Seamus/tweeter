# Tweeter development handoff

Updated November 18, 2026 for a Codex session taking over on another machine.

## Read first

Read `docs/PERSISTENCE-PLAN.md`, `docs/PERSISTENCE-STORAGE.md`, and
`AI-ATTRIBUTION.md`. The owner approved the persistence plan on November 18.

**Machine change:** the owner reports that the takeover machine already has AWS
CLI authentication configured. The previous session deferred AWS work because its
execution environment lacked AWS configuration. That was a device limitation,
not a permanent prohibition on AWS work. Use the takeover machine's existing
configuration; verify identity, region, and resources before resuming the deferred
checks. Do not copy credentials, create new credentials, or log secret values.
This handoff update did not inspect AWS or perform a deployment.

## Exact repository and review state

- Repository: https://github.com/BYU-Seamus/tweeter
- `main` / `origin/main`: `93858b1`, containing merged prior integration PR #11.
- Current persistence integration branch: `feature/persistence-integration`.
  Its planning commit is `f1177b7`, based on that main.
- Current topic branch: `feature/storage-foundation`, pushed to origin.
- **Open review gate:** [PR #12](https://github.com/BYU-Seamus/tweeter/pull/12),
  `feature/storage-foundation` → `feature/persistence-integration`.
  Last checked November 18: OPEN, no reviews or comments. Recheck GitHub rather
  than assuming this remains true. The owner has not authorized its merge.
- Four implementation commits: `6622b21`, `d4a9e62`, `f25ac3b`, `7e81497`.
  A later documentation commit carries this cross-machine handoff.
- PRs #3–#10 were merged into the previous `feature/backend-integration` branch;
  PR #11 merged that work into main. Do not resume the old integration or
  `feature/final-verification` workflow. PRs #1/#2 were abandoned and closed.
- The original checkout was `/home/moose/repo/schoolwork/cs340/tweeter`. Locate the
  actual clone on the destination; do not assume that path, local branches,
  ignored environment files, dependencies, or temporary tools exist there.

## Restart procedure

1. Inspect `git status --short --branch` and preserve all local changes. Read any
   applicable AGENTS.md instructions. Do not reset, clean, or overwrite work.
2. Run `git fetch origin`, then use `gh pr view 12` and
   `gh pr list --state open` to check current state and requested revisions.
   On a clean checkout, use `gh pr checkout 12` if it is still open and this is
   the next eligible task. Do not resurrect its topic branch if it has merged.
3. If PR #12 is open, address actual review requests or finish its deferred
   foundation verification as appropriate, and then stop for owner review. Do not
   start PR 2 or merge PR #12 just because a new session has started. If no work
   is requested or eligible, report that it is waiting for review.
4. Restore local dependencies with `npm ci` and run the local checks below when
   rebuilding/validating on the destination. Do not rely on `/tmp` from the source
   machine; it is not transferred by Git.
5. For AWS continuation, first verify existing CLI authentication and target
   resources using the procedure below. Record actual outcomes and dates. Do not
   count historical deployment evidence as verification of the new adapters.
6. Once PR #12 is merged with owner authorization and next-task direction is
   clear, fetch the updated integration branch and create a fresh
   `feature/accounts-and-sessions` topic branch from it for PR 2.

## Review, implementation, and attribution rules

- One PR at a time. All persistence topic PRs target
  `feature/persistence-integration`. Create each fresh topic branch from the
  updated integration branch after the previous PR is merged or closed with
  clear owner direction. No stacked branches.
- Use GitHub CLI (`gh`) for PR management. Stop after opening/updating a PR for
  owner review. Never merge without explicit authorization.
- Keep main unchanged until persistence is complete and the owner authorizes
  the eventual final integration merge. Do not submit to Canvas.
- Use meaningful incremental conventional commits (`feat:`, `fix:`, `test:`,
  `refactor:`, `docs:`, `chore:`). Messages describe project behavior, never course,
  rubric, milestone, or specification steps. Use actual dates; do not manufacture
  a multi-day history or pad commits. Follow the approved schedule/review gates.
- Do not rewrite pushed history or force-push without explicit permission.
- Every created/modified TypeScript file starts with
  `// AI-assisted: see AI-ATTRIBUTION.md`, including tests and scripts.
- Append accurately dated attribution for every commit: list every changed,
  created, or deleted file, `Tool: OpenAI Codex`, a concrete `Task`, and
  `Review: TODO`. Include non-TypeScript files and AI-ATTRIBUTION.md itself.
  Preserve completed owner review entries verbatim; never claim human review.
- Use Jest and @typestrong/ts-mockito. Mock isolated collaborators and use real
  domain objects for serialization/behavior. Do not add another test runner.
- Keep this handoff current in each PR. Do not spawn subagents unless requested.

## Implemented in PR #12

Six database-agnostic DAO interfaces plus abstract DAOFactory, server-only
credential/session records, and adapter-neutral errors. Concrete DynamoDB adapters
support conditional user creation, strongly consistent session reads, monotonic
refresh without resurrection, logout deletion, atomic relationship/count changes,
inverse-index relationship pages, ordered status identities, scoped opaque
cursors, conditional story writes, and idempotent feed batches with bounded
unprocessed-item retries. S3 supports MIME/signature/size checks, generated keys,
public image URLs, and compensating cleanup. AwsDAOFactory reuses SDK clients.

SAM defines five retained tables, an inverse follow index, session TTL, a retained
image bucket, environment variables, and per-feature IAM. Public GET is limited to
`image/*`; ACLs are disabled. Capacity is 1 RCU/1 WCU for each table and the index
(6 of each total before other account resources). The source template exceeds
CloudFormation's inline size limit; use packaged deployment through S3.

**Services and handlers are not wired to these adapters yet.** The current runtime
still uses FakeData. Authoritative service authorization, bcrypt password hashing,
real registration/login/logout, relationship service persistence, API cursor/ID
changes, and posting/fanout orchestration are subsequent planned PRs. In
particular, multi-batch fanout is not atomic; durable recovery and follow-time
semantics still need implementation. Do not call this a completed persistent app.

## Verification completed on the source machine

November 18, 2026:

- Shared, server, and web production builds pass.
- Server: 148 tests in 11 suites, including 38 new storage adapter tests.
- Web: 67 tests in eight suites. Existing CommonJS/large-chunk warnings remain.
- Factory separately bundles for Node 22 and imports without AWS configuration.
- cfn-lint 1.60.1: zero findings.
- SAM CLI 1.173.0: local validation and build pass for all fourteen functions.
  Optional metadata writes under the read-only home emitted nonfatal warnings;
  artifacts were written to `/tmp`. Bundles already contain dependencies, so SAM's
  missing-package.json copy notices were expected.
- No AWS resource inspection, credentials setup, change set, deployment, or live
  adapter/integration test was performed in that session.

From the repository root:

```sh
npm ci
npm run build --workspace tweeter-shared
npm run build --workspace tweeter-server
npm test --workspace tweeter-server
npm run build --workspace tweeter-web
npm test --workspace tweeter-web -- --runInBand
cfn-lint tweeter-server/template.json
sam validate --lint --region us-east-1 --template-file tweeter-server/template.json
sam build --template-file tweeter-server/template.json
```

If tools need restoration, keep SAM and standalone cfn-lint in separate virtual
environments because SAM pins an older cfn-lint. Old temporary paths were
`/tmp/tweeter-storage-lint`, `/tmp/tweeter-storage-sam`, and
`/tmp/tweeter-storage-sam-build`; they are disposable, not portable dependencies.
`SAM_CLI_TELEMETRY=0` can disable telemetry. Do not repeat tests merely to pad work.

## AWS continuation on the authenticated machine

The following is the last recorded deployment context, not a fresh inspection:

- AWS account: `697589240884`; region: `us-east-1`; profile: `default`.
- Active development stack: `tweeter-users-dev`.
- API base URL: `https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev`.
- Fourteen routes: four user, seven follow, three status. See `docs/api/README.md`
  and the embedded Swagger in `tweeter-server/template.json`.
- Old failed stack `tweeter-user-api-dev` rolled back. Do not delete it or other
  resources as unsolicited cleanup. SAM previously created an artifact bucket.

Start with read-only checks using the machine's existing authentication:

```sh
aws sts get-caller-identity --profile default
aws configure get region --profile default
aws cloudformation describe-stacks --stack-name tweeter-users-dev --region us-east-1 --profile default
aws cloudformation list-stack-resources --stack-name tweeter-users-dev --region us-east-1 --profile default
```

If the destination uses another profile or SSO setup, use that existing setup and
verify the account before making changes. Do not dump credential files or secret
settings. Check account/bucket public-access restrictions, current table capacity,
and stack state before deployment; do not weaken account-wide restrictions just
to make public image access work. Reuse the existing stack and review the packaged
change set, particularly any replacements/retained resources. A handoff restart
is not permission to merge the pending PR or bypass its review gate.

Remaining AWS verification for the foundation: real conditional writes and
transactions, inverse-index pagination/propagation, session refresh/delete races,
TTL configuration, scoped IAM under actual Lambda roles, and S3 upload/public GET/
cleanup. Use uniquely named, explicitly scoped test records; do not reset shared
tables or delete unrelated data. Preserve the same status identity when checking
retry behavior. Record evidence in docs and attribution on the current eligible PR.
Deployment commands/configuration are in `tweeter-server/README.md` and
`tweeter-server/samconfig.toml`; neither live deployment nor end-to-end persistence
has been verified yet. The approved plan places full deployment/end-to-end
verification in PR 5; do not switch the runtime early to compensate for unwired
services in PR #12.

Existing deployed Jest suites still assert dummy users/counts/status lists.
They are historical API regressions, not persistence tests, and must be updated
in PR 5 before asserting live persistence. Previous results were 29 deployed tests
in two suites. The owner recorded prior browser verification in
`docs/VERIFICATION.md`; preserve those notes and add new dated evidence separately.

On a fresh clone, ignored `tweeter-web/.env.local` is absent. Copy `.env.example`
and set VITE_API_URL to the verified stack output; restart Vite/rebuild after
changes. Never put AWS credentials in frontend configuration. A deployed stage
previously briefly returned 403 after updates, so verify public URLs after stack
completion rather than relying only on API Gateway test invocations.

## Remaining plan and references

After PR #12, continue sequentially with accounts/sessions/authorization (PR 2),
persistent follows/counts (PR 3), stored stories/precomputed feeds (PR 4), and
updated deployed tests/demo setup/deployment/documentation (PR 5). The complete
approved boundaries, planned commits, design principles, and sources are in
`docs/PERSISTENCE-PLAN.md`. Do not skip the review gate between PRs.

Retain database-agnostic interfaces and Abstract Factory; services must never
instantiate concrete DAOs. Preserve presenter signatures and DTO separation.
Sessions expire after inactivity (planned configurable default 30 minutes), with
server-side expiry checks independent of DynamoDB TTL. Derive actors from sessions.
Feed contents are precomputed: no old-post backfill on follow, and already delivered
posts survive unfollow. Stable IDs/cursors must handle equal timestamps. Large-scale
queue/performance work is deferred to the later scalability phase.

Current requirements: https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4a/milestone-4a.md
FAQ: https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4a/milestone-4-faq.md
Project behavior: https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/project-overview/tweeter.md

Existing artifact regeneration: `python3 scripts/package-source.py` creates the
ignored source ZIP/manifest; `docs/diagrams/` contains editable PlantUML and PDF
regeneration instructions. Regenerate deliverables after relevant final changes;
no submission has been authorized.
