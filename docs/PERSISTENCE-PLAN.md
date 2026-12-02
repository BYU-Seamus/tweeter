# Persistence implementation plan — approved

Prepared and approved November 18, 2026. Initial implementation deferred AWS work
because the source execution environment lacked configuration. The owner now
reports existing AWS CLI authentication on the takeover machine: use its existing
configuration and verify identity/region/resources before resuming deferred checks.
Do not create/copy credentials or claim unperformed verification. The PR review
gates and planned deployment scope still apply; see DEVELOPMENT-HANDOFF.md.

## Starting point and branch workflow

- `origin/main` at `93858b1` contains the completed API integration. GitHub confirms
  PRs #10 and #11 are merged and no PR is open. Older pending-work statements in
  DEVELOPMENT-HANDOFF.md are stale; retain the owner's completed review notes.
- New integration branch: `feature/persistence-integration`, created from that
  current main. Keep main unchanged throughout this work.
- After approval, push the integration branch using Git and use `gh` to inspect,
  create, and manage PRs. Each implementation PR gets a fresh topic branch from
  the latest integration branch and targets `feature/persistence-integration`.
- One PR at a time. Open the PR, provide validation evidence, and stop for review.
  Do not start the next topic branch until the previous PR is merged or closed
  with clear owner direction. No stacked branches, self-merges, rewritten pushed
  history, or force-pushes.
- Once all functionality and final verification are complete, open one final PR
  from `feature/persistence-integration` to `main` and stop for owner review.
  Do not submit anything to Canvas.

## Design and course principles

Follow the existing Presenter → client service → ServerFacade → ClientCommunicator
→ API Gateway → Lambda/handler → server service flow. Add service → DAO interface
→ DynamoDB/S3 adapter below it. Preserve presenter signatures and domain/transport
separation; make coordinated DTO changes only where reliable pagination needs them.

1. **DAO/Adapter and dependency inversion:** define database-agnostic UserDAO,
   SessionDAO, FollowDAO, StoryDAO, FeedDAO, and ProfileImageDAO interfaces.
   Interfaces expose domain records/pages and behavior, never AWS commands,
   DynamoDB attribute maps, bucket settings, or SDK exceptions. Credentials stay
   in server-only records and never appear in shared public User DTOs.
2. **Abstract Factory:** define a DAOFactory interface and an AWS implementation.
   The Lambda composition layer selects the concrete factory and passes it to
   services. Services obtain DAOs through that abstraction and never instantiate
   concrete DAOs. Tests substitute mocked factories/DAOs with ts-mockito.
3. **Composition and focused reuse:** share authorization, error translation,
   pagination helpers, and batch-write retry behavior through small collaborators.
   Use generics where page types actually repeat; avoid an inheritance hierarchy
   that obscures distinct user, relationship, and status operations.
4. **DynamoDB access-pattern design:** query partitions/indexes rather than scan
   whole tables. Store follower/followee counts rather than count all relationships
   on reads. Use conditional writes and transactions to protect invariants.
5. **Separation of responsibilities:** handlers validate/serialize, services enforce
   business rules, and adapters own storage layout and AWS error translation.
   Reuse AWS SDK v3 clients across warm Lambda invocations.

### Proposed storage and behavior

| Resource | Keys / purpose |
| --- | --- |
| Users | PK alias; public profile, password hash, follower/followee counts |
| Sessions | PK token digest; owning alias, last activity, expiry; TTL for cleanup |
| Follows | PK follower alias, SK followee alias; inverse GSI for followers |
| Stories | PK author alias, SK ordered status key; newest-first queries |
| Feeds | PK recipient alias, SK ordered status key; stored status/author data |
| Profile images | S3 objects with server-generated keys and validated content type |

- Use `bcryptjs` for salted password hashing and comparison; verify its chosen
  version's TypeScript declarations and the requested `@types/bcryptjs` setup.
  Reject duplicate aliases atomically. Registration uploads a photo, creates a
  real user, and signs them in with an initially empty feed. Document and implement
  cleanup for failures between S3 upload, user creation, and session issuance.
- Generate unpredictable server tokens. Configure an inactivity timeout, proposed
  default **30 minutes**. Validate stored expiry on every authenticated operation,
  refresh activity atomically, and delete sessions on logout. Do not trust the
  timestamp or identity supplied by the client. TTL is cleanup, not validation.
  Prevent a late refresh from recreating a logged-out or expired session.
- Login/register establish identity using credentials; all other existing feature
  routes validate the session. Derive follow actors and post authors from the
  session, and prevent reading another user's private feed. Existing profile,
  story, and relationship read contracts retain their authenticated API behavior.
- Translate expected errors into useful 400/401/403/409 responses as appropriate,
  retain masked 500 responses, and preserve JSON/CORS on every response and OPTIONS.
  Update SAM/OpenAPI definitions and client error handling together.
- Follow/unfollow changes a relationship and both users' counts in one transaction.
  Reject self-follow, duplicate follow, and unfollow of an absent relationship;
  failures/retries must not corrupt counts. Page both directions using the table
  and inverse index, then hydrate public users without exposing credentials.
- Persist stories and precompute feeds at posting time. Do not assemble feeds by
  querying followees' stories at read time. Deliver only to users following the
  author at posting time; do not backfill old posts on follow, and do not remove
  delivered posts on unfollow. Capture relationship timing consistently for fanout.
- Use stable, collision-resistant ordered status keys and opaque continuation
  cursors if the current last-status DTO cannot identify the exact persisted key.
  Keep optional IDs/cursors backward compatible where practical; update the full
  shared/server/client path and test equal-timestamp posts and terminal pages.
- Initially fan out synchronously for small datasets. Process all follower pages,
  batch at most 25 writes, and retry unprocessed items with bounded backoff. Use
  stable delivery keys so retries do not duplicate feed rows. Define retry/failure
  behavior for partial delivery and do not acknowledge incomplete fanout as success.
  Large-scale queues and performance work belong to Part B.
- Extend the existing SAM stack with tables, index, TTL, image bucket, environment
  variables, and narrowly scoped IAM permissions. Provision conservatively: propose
  1 RCU/1 WCU per table and index initially, below the stated aggregate free-tier
  allowance. No autoscaling or capacity increases without an explicit need.
  Serve profile objects through a bucket policy limited to the image prefix;
  keep public writes blocked and ACLs disabled. Confirm account-level public-read
  constraints during resource inspection and resolve any conflict before deployment.
  Validate image size/type before upload, including a clear oversized-image error
  for the previously reported registration hang.

## Planned review PRs and commits

Every PR includes its relevant tests, attribution entries, and handoff updates.
The following **22 planned substantial implementation commits** describe project
behavior only. Actual boundaries may change for coherence or review feedback;
do not pad commits or manufacture dates.

### PR 1: Storage abstractions and AWS adapters

Topic branch: `feature/storage-foundation`.

1. `feat: define storage contracts and abstract DAO factory`
2. `feat: add DynamoDB user and session adapters`
3. `feat: add relationship and timeline storage adapters`
4. `feat: provision persistent storage and profile image uploads`

Deliver interfaces/factory, server-only records, AWS client configuration, concrete
adapters, S3 adapter, SAM resources/policies, and access-pattern documentation.
Do not switch live services yet. Verify adapter commands, conditional failures,
ordered queries, cursors, image uploads, and unprocessed-write handling with Jest;
compile all workspaces and validate/build SAM. Check dependency packaging.

### PR 2: Real accounts, sessions, and authorization

Topic branch: `feature/accounts-and-sessions`.

1. `feat: register persistent accounts with hashed passwords and photos`
2. `feat: authenticate accounts and issue persistent sessions`
3. `feat: enforce sliding session expiry and logout revocation`
4. `feat: authorize API operations and return actionable errors`
5. `test: cover account lifecycle and authorization failures`

Replace user FakeData and wire the factory into Lambda composition. Introduce
AuthorizationService and apply it across existing user/follow/status operations,
even while the latter services await persistence. Test wrong passwords, missing
users, duplicate aliases, upload/registration failures, expiration boundaries,
activity refresh, logout/refresh races, forged identities, and error/CORS contracts.
Use an injectable clock for deterministic expiration tests. Adapt affected tests;
never retain dummy credentials as a production fallback.

### PR 3: Persistent relationships and counts

Topic branch: `feature/persistent-follows`.

1. `feat: persist follow relationships with atomic count updates`
2. `feat: load follower and followee pages from storage`
3. `feat: replace dummy relationship status and counts`
4. `test: verify relationship invariants and cursor pagination`

Replace all FollowService FakeData. Test count tuple ordering, current session
actor, nonexistent targets, repeated operations, transaction failure, both query
directions, empty/end pages, and concurrent/retried changes. Document inverse-index
eventual consistency and account for it in live checks.

### PR 4: Persistent stories and precomputed feeds

Topic branch: `feature/persistent-timelines`.

1. `feat: persist authenticated posts with stable status identifiers`
2. `feat: paginate stored stories and feeds with stable cursors`
3. `feat: distribute new posts to stored follower feeds`
4. `fix: make feed delivery retries safe after partial writes`
5. `test: verify timeline ordering and follow-time delivery rules`

Replace remaining server FakeData. Coordinate any shared DTO/client changes.
Test author spoofing, owner-only feeds, newest-first order, timestamp collisions,
more than 10 items, multiple follower pages, more than 25 feed writes, retry
exhaustion, and duplicate-free continuation. Verify a follow gets future posts
only and an unfollow preserves older delivered posts. Explain the synchronous
fanout limit and partial-failure recovery; do not claim Part B scalability.

### PR 5: Deployment and full-system verification

Topic branch: `feature/persistence-verification`.

1. `test: replace dummy API expectations with persistent lifecycle checks`
2. `feat: add a repeatable isolated demo data setup`
3. `fix: resolve deployed persistence integration issues`
4. `docs: record persistent API verification and review handoff`

The fix commit is conditional on actual findings; use a meaningful verification
commit if no fix is needed, without inventing a defect or padding history.
Remove assumptions about Allen Anderson, random counts, 21 users, 44 statuses,
and nonpersistent posts from deployed tests. Use uniquely named test users and
explicitly scoped test data; do not delete unrelated data. Ensure a tab has more
than 10 real items. Demo setup must be repeatable without resetting shared tables.

Validate SAM/cfn-lint and inspect the change set, then deploy the existing stack.
Run local Jest suites (Jest + @typestrong/ts-mockito), all production builds, and
real deployed suites without mocks. Verify registration/photo retrieval, valid and
invalid login, session refresh/expiry/logout, profiles, relationship counts/pages,
posting/story/feed rules, durable reloads, failures, and CORS/preflight. Test the
actual client facade/services as well as HTTP contracts. Use a short timeout only
in an isolated test configuration when proving expiry.

Perform browser smoke checks if a browser is available; otherwise clearly record
the exact owner checks still required and keep completion pending. Refresh API
export/reference, architecture/sequence documentation where behavior changed,
verification evidence, and source packaging as appropriate. Record real results,
dates, deployment resources, and limitations. No passoff/submission is automatic.

## Schedule and attribution

- Tentative pace after approval: work day 1 PR 1; day 2 PR 2; day 3 PR 3;
  day 4 PR 4; day 5 PR 5. Review gates govern progress. Confirm the current
  substantial-commit/day requirement before final passoff; use actual working
  dates and never backdate or compress later work without owner direction.
- Every created/modified TypeScript file starts with
  `// AI-assisted: see AI-ATTRIBUTION.md` (including tests and scripts).
- For each commit, append an accurately dated AI-ATTRIBUTION.md entry listing
  every created/modified/deleted file, `Tool: OpenAI Codex`, a concrete `Task`,
  and `Review: TODO`. Include documentation, configuration, generated committed
  artifacts, and the attribution log itself. Preserve completed owner reviews
  verbatim. Record only work that actually occurred, not planned tests or reviews.
- Update DEVELOPMENT-HANDOFF.md in each PR with branch/PR state, checks, deployed
  changes, limitations, and the exact next eligible task. Replace stale workflow
  instructions with this approved workflow while retaining relevant history.
- Commit messages must never mention the course, rubric, milestone numbers, or
  specification steps. The proposed messages above follow the existing prefixes.
- Record the approved plan, its attribution, and the refreshed handoff in a
  planning commit before PR 1. Live AWS checks remain deferred under the owner
  availability constraint above if the active execution environment still cannot
  authenticate; the takeover machine is reported to have existing CLI auth.

## Sources consulted

- [Milestone 4A requirements](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4a/milestone-4a.md)
- [FAQ](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4a/milestone-4-faq.md)
- [Project behavior and session rules](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/project-overview/tweeter.md)
- [DAO/Adapter instruction](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/abstracting-dependencies-adapter-dao/abstracting-dependencies-adapter-dao.md)
- [Dependency inversion / Abstract Factory instruction](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/dependency-inversion-abstract-factory/dependency-inversion-abstract-factory.md)
- [DynamoDB table/index exercise](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/cloud-datastore-dynamodb/dynamodb-exercise-1.md)
- [DAO pagination exercise](https://github.com/BYU-CS-340/softwaredesign/blob/main/instruction/abstracting-dependencies-adapter-dao/dynamodb-exercise-2.md)
- Local DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md, verification record, server
  services/handlers, shared DTOs, and GitHub PR history.
