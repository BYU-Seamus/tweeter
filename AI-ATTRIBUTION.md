# AI attribution log

Entries record Codex contributions and the project owner's review of each change. Changed TypeScript files also start with `// AI-assisted: see AI-ATTRIBUTION.md`.

Note from project owner: I worked through a detailed plan with OpenAI Codex and then reviewed each file with comments to ask questions, clarify understanding, etc., for each commit via a GitHub pull request. There is not a line in this code that I have not personally reviewed.

## 2026-11-15: package.json, package-lock.json, .gitignore, tweeter-server/package.json (new file), tweeter-server/tsconfig.json (new file), tweeter-server/build.cjs (new file), tweeter-server/src/index.ts (new file), AI-ATTRIBUTION.md (new file)
- Tool: OpenAI Codex
- Task: Add the server workspace and a build that bundles shared dependencies into separate Lambda entry points.
- Review: In line with project specs, nothing out of the ordinary except I didn't know what a `cjs` file is. Now I do.

## 2026-11-15: tweeter-shared/src/model/net/Dtos.ts (new file), tweeter-shared/src/model/net/UserApi.ts (new file), tweeter-shared/src/index.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Define explicit network DTO conversions and user request/response contracts while preserving local-storage formats.
- Review: Pretty standard DTO objects as well as a static helper class to translate back and forth between (more) raw data and DTO objects.

## 2026-11-15: tweeter-web/src/network/ClientCommunicator.ts (new file), tweeter-web/src/network/ServerFacade.ts (new file), tweeter-web/vite.config.ts, tweeter-web/.env.example (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add JSON POST transport with HTTP/application error handling, an injectable facade foundation, and Vite API URL configuration compatible with Jest.
- Review: Provides a ClientCommunicator class for HTTP request transportation and a ServerFacade to call the ClientCommunicator with the appropriate endpoint. I understand the server facade will have more responsibilities in the future.

## 2026-11-15: tweeter-server/template.json (new file), tweeter-server/samconfig.toml (new file), tweeter-server/README.md (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Prepare a regional SAM API foundation with CORS gateway errors, isolated deployment settings, and build/configuration instructions. No attribution marker was added to the template per the user's source-code attribution preference.
- Review: Introduces a number of boilerplate files and a nice readme for how to build everything.

## 2026-11-15: tweeter-server/src/service/UserService.ts (new file), tweeter-server/src/handler/UserHandler.ts (new file), tweeter-server/src/handler/LoginLambda.ts (new file), tweeter-server/src/handler/RegisterLambda.ts (new file), tweeter-server/src/handler/LogoutLambda.ts (new file), tweeter-server/src/handler/GetUserLambda.ts (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Move dummy user behavior into server services and add four thin Lambda entry points with shared JSON validation, DTO conversion, and CORS error responses.
- Review: A lot of code moved over from the old `model.service` layer. Functionally still the same except that it runs with AWS Lambda now.

## 2026-11-15: tweeter-server/template.json, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Connect the four user Lambdas to documented POST routes with declared success and error responses.
- Review: Uses Swagger/OpenAPI description schema along with AWS infastructure to create the POST routes.

## 2026-11-15: tweeter-web/src/network/ServerFacade.ts, tweeter-web/src/model.service/UserService.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Route all four client user operations through the facade, encode registration images, and reconstruct domain objects without changing presenter-facing signatures.
- Review: We finally replace the code in our `model.service` layer with calls to the server facade that we built earlier. We also create the appropriate "endpoints" or functions on our server facade that our client can call.

## 2026-11-15: tweeter-server/test/user.test.cjs (new file), tweeter-web/test/network/UserApi.test.ts (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add focused checks for domain reconstruction, image encoding, user handler results, malformed input, and transport/server errors.
- Review: I checked the tests to make sure they actually test what I want them to. They check out, but I failed to specify that I wanted them written using `ts-mockito` and `jest`. I'll approve the PR for now, but include that in my notes for the next planning session. The server tests aren't strictly required by the spec IIRC, but I think it's good to have them.

## 2026-11-15: tweeter-server/template.json, tweeter-server/samconfig.toml, tweeter-server/README.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add explicit Swagger Lambda proxy integrations after AWS rejected methods without integrations. Use the new tweeter-users-dev stack because the original attempt rolled back; clarify SAM configuration-path handling.
- Review: This was some resolving of incorrect names and adding the Lambda proxy integrations AWS required. I reviewed the routes and configuration after that fix.

## 2026-11-15: tweeter-web/src/network/ClientCommunicator.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Reject null and non-object JSON responses with a meaningful transport error.
- Review: This was a nice edge case error fix in line with commandment 10.

## 2026-11-15: DEVELOPMENT-HANDOFF.md (new file), tweeter-web/.env.local (new ignored local file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Record deployed configuration, verification evidence, limitations and the next two sessions' work; configure the local web client to use the deployed user API. Keep local environment configuration out of git.
- Review: I had OpenAI Codex create a development handoff script for the next agent iteration. It mistakenly says to *not* put attribution comments in source code, though, which I need to correct.

## 2026-11-15: DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Correct the handoff to reflect pending feature PR review, preserve the previous merged state on a backup branch, and restore the integration base so both feature groups can be reviewed before merging.
- Review: I had Codex create PRs intead of merging directly so that I could review, comment, &c., but it merged it straight away. I had it undo this. This is just it's note to the next agent about what happened.

## 2026-11-15: tweeter-server/src/index.ts, tweeter-shared/src/index.ts, tweeter-shared/src/model/net/Dtos.ts, tweeter-shared/src/model/net/UserApi.ts, tweeter-web/src/network/ClientCommunicator.ts, tweeter-web/src/network/ServerFacade.ts, tweeter-web/vite.config.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add the requested attribution header to every TypeScript file introduced or modified by the API foundation and update the attribution policy.
- Review: After I noticed Codex was not adding the AI attribution header to modified typescript files, I went ahead and had it go back to update all these files. Reviewed the changes and it worked as expected, including updating the development handoff file.

## 2026-11-15: tweeter-server/src/handler/GetUserLambda.ts, tweeter-server/src/handler/LoginLambda.ts, tweeter-server/src/handler/LogoutLambda.ts, tweeter-server/src/handler/RegisterLambda.ts, tweeter-server/src/handler/UserHandler.ts, tweeter-server/src/service/UserService.ts, tweeter-web/src/model.service/UserService.ts, tweeter-web/test/network/UserApi.test.ts, tweeter-web/src/network/ServerFacade.ts, DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Carry foundation attribution headers into the dependent user API branch, preserve its facade methods during merge, add headers to the remaining changed TypeScript files, and update handoff guidance.
- Review: Nothing to review more than the previous commit.

## 2026-11-15: tweeter-server/package.json, package-lock.json, tweeter-server/tsconfig.test.json (new file), tweeter-server/test/user.test.cjs (deleted file), tweeter-server/test/UserHandler.test.ts (new file), tweeter-server/test/UserService.test.ts (new file), tweeter-server/test/Dto.test.ts (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Replace Node's CommonJS server tests with TypeScript Jest suites. Use ts-mockito to isolate handler/service interactions, retain real dummy-service and DTO behavior checks, and configure test-only TypeScript compilation without changing production builds.
- Review: Successfully re-implemented the server tests.

## 2026-11-15: tweeter-server/README.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Document the server Jest command, ts-mockito's role, local-only test scope, and separate production build verification.
- Review: Good docs update with test commands

## 2026-11-15: DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Refresh the restart handoff with merged PRs, the Jest/ts-mockito baseline, original schedule, remaining feature groups and resources, and a strict one-PR-at-a-time review workflow. Preserve all completed human-review notes.
- Review: Just git management stuff, no actual code changes

## 2026-11-16: tweeter-server/src/service/FollowService.ts (new file), tweeter-server/test/FollowService.test.ts (new file), tweeter-shared/src/index.ts, tweeter-shared/src/model/net/FollowApi.ts (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Define follow request/response contracts and move all seven dummy follow operations to a server service; verify alias omission, cursor continuation, dummy counts, and tuple ordering with Jest and ts-mockito.
- Review: Doing what we did with the UserService but with the FollowService instead + tests. Looks good.

## 2026-11-16: tweeter-server/src/handler/ApiHandler.ts (new file), tweeter-server/src/handler/FollowHandler.ts (new file), tweeter-server/src/handler/FollowLambda.ts (new file), tweeter-server/src/handler/GetFolloweeCountLambda.ts (new file), tweeter-server/src/handler/GetFolloweesLambda.ts (new file), tweeter-server/src/handler/GetFollowerCountLambda.ts (new file), tweeter-server/src/handler/GetFollowersLambda.ts (new file), tweeter-server/src/handler/IsFollowerLambda.ts (new file), tweeter-server/src/handler/UnfollowLambda.ts (new file), tweeter-server/src/handler/UserHandler.ts, tweeter-server/test/FollowHandler.test.ts (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add seven thin follow Lambda entry points and validated DTO delegation; share user/follow JSON parsing and 200/400/500 CORS handling without changing user behavior. Verify success, malformed input, base64 requests, and masked service failures across 72 passing server tests.
- Review: We created a FollowHandler, which shares a lot with the UserHandler, so that common code was extracted.

## 2026-11-16: tweeter-web/src/model.service/FollowService.ts, tweeter-web/src/network/ServerFacade.ts, tweeter-web/test/network/FollowApi.test.ts (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Route all seven client follow operations through ServerFacade and JSON POST transport, removing local FakeData and artificial delays while preserving presenter signatures, explicit DTO conversion, pagination, and count tuples. Add forwarding and transport coverage; 38 web tests and the web build pass.
- Review: We use the server facade to reach our server from the client. Checks out.

## 2026-11-16: tweeter-server/README.md, tweeter-server/src/handler/UserHandler.ts, tweeter-server/template.json, tweeter-web/src/network/ServerFacade.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Wire seven documented follow POST routes to independent SAM functions, add request/response schemas and API usage/validation documentation, and align handler indentation and facade import formatting. Validate with pinned cfn-lint, SAM build, CloudFormation change-set checks, managed Guard rules, and the complete passing Jest suites; document the four development-configuration Guard failures accurately.
- Review: I had Codex update the docs based on what's been done so far and tidy up the UserHandler.

## 2026-11-16: DEVELOPMENT-HANDOFF.md, tweeter-server/README.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Record the completed in-place follow deployment, successful direct Lambda/API Gateway and actual-client public endpoint verification, 72 server/38 web passing tests, validation and browser/audit limitations, and the mandatory follow PR review gate before status work. Preserve all completed attribution reviews.
- Review: This is another docs update commit I had Codex author.

## 2026-11-16: tweeter-web/src/presenter/UserInfoPresenter.ts, tweeter-web/src/components/userInfo/UserInfoComponent.tsx, tweeter-web/test/presenter/UserInfoPresenter.test.ts (new file), DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Resolve F1 by associating profile reads and follow/unfollow results, errors and loading cleanup with the current profile generation, invalidating pending work on effect cleanup, and adding controlled-promise Jest/ts-mockito regressions for out-of-order responses and navigation. Verify 56 passing web tests and the production build; update the handoff to record merged follow work and the pending fix review gate.
- Review: There was a race condition error wherein if you load two profiles in quick succession, the results of the former could populate in the view of the latter. I had codex fix this by introducing profile generation.

## 2026-11-16: tweeter-server/src/service/StatusService.ts (new file), tweeter-server/test/StatusService.test.ts (new file), tweeter-shared/src/index.ts, tweeter-shared/src/model/net/StatusApi.ts (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Define shared feed/story/post contracts and move the remaining dummy status operations into a server service. Verify complete serialized-cursor pagination, unknown-cursor fallback, unchanged unfiltered FakeData results, and nonpersistent posting.
- Review: I had codex create the new status service for the tweeter-server module complete with tests. It follows the same format as the user and follow services.

## 2026-11-16: tweeter-server/src/handler/GetFeedLambda.ts (new file), tweeter-server/src/handler/GetStoryLambda.ts (new file), tweeter-server/src/handler/PostStatusLambda.ts (new file), tweeter-server/src/handler/StatusHandler.ts (new file), tweeter-server/test/StatusHandler.test.ts (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add separate feed, story and post Lambda entry points using the shared JSON/error/CORS wrapper, validate nested status DTOs and page cursors, and verify delegation, serialization, base64 requests, malformed requests and masked failures. All 110 server tests pass.
- Review: Had it implement the final 3 of the 14 lambda handlers in the same format as the previous 11. This is along with the accompanying Status Handler that, again, is in the same form as the user and follow handlers.

## 2026-11-16: tweeter-web/src/model.service/StatusService.ts, tweeter-web/src/network/ServerFacade.ts, tweeter-web/test/network/StatusApi.test.ts (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Route feed pages, story pages and posting through ServerFacade and JSON POST transport, preserving service signatures and status cursors while removing the last client FakeData calls and artificial delay. Verify nested domain/segment reconstruction, cursor serialization, posting and errors; 67 web tests and the production build pass.
- Review: I had codex link the final 3 endpoints to the client via the server facade (with accompanying tests).

## 2026-11-16: tweeter-server/README.md, tweeter-server/template.json, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add the three documented status POST routes, request/response schemas and independent SAM functions; validate all fourteen bundles and integrations with cfn-lint, SAM build and CloudFormation change-set checks. Document 110 server/67 web passing tests, unchanged managed Guard findings and browser/audit limits.
- Review: I had codex create the routes in tweeter-server and update the docs.

## 2026-11-16: DEVELOPMENT-HANDOFF.md, tweeter-server/README.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Record the completed in-place status deployment and live feed/story/post verification, including two complete 44-status page chains, domain reconstruction, nonpersistent posting, validation/CORS, and passing user/follow regressions. Update merged fix history, test totals, deployment details, limitations and the mandatory status review gate before November 17 final verification/documents.
- Review: I had codex do a final update on docs and progress before I create PR #9.

## 2026-11-16: tweeter-web/integration/DeployedApi.test.ts (new file), tweeter-web/jest.integration.config.cjs (new file), tweeter-web/package.json, tweeter-web/tsconfig.integration.json (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add a separate Node-environment Jest integration command using native fetch and no mocks. Verify all fourteen deployed feature paths with 15 passing tests, including required facade registration/followers/counts and client StatusService story retrieval, complete cursor chains, domain reconstruction and dummy posting behavior.
- Review: I had codex create some tests for the deployed api.

## 2026-11-16: docs/api/README.md (new file), docs/api/tweeter-swagger.json (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Publish API Gateway documentation version 2026-11-16-final-api to dev and preserve the deployed Swagger 2.0 export with API Gateway integration extensions. Verify all fourteen method descriptions, AWS proxy integrations and 200/400/500 response definitions; add a human-readable endpoint/DTO reference.
- Review: This is a docs commit, which consists pretty much of just copying the api schema into the docs folder.

## 2026-11-16: docs/diagrams/README.md (new file), docs/diagrams/post-status-sequence.puml (new file), output/pdf/post-status-sequence.pdf (new file), scripts/render-sequence.py (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Create an editable PlantUML status-submission sequence and a vector PDF through the PDF skill. Follow the actual async client/server calls, DTO conversion, API Gateway, Lambda/handler and listener success notification; render and visually verify the final warning-free PDF and document regeneration.
- Review: I worked together with codex to create a sequence diagram demonstrating what happens when a user successfully sends a status. Codex was especially helpful in making it look very nice. PlantUML is the language I've used for all the previous sequence/class diagrams as well.

## 2026-11-16: tweeter-web/integration/HttpContract.test.ts (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add deployed HTTP contract checks for successful responses, invalid-request 400s and OPTIONS preflight on every feature route. Verify success/error CORS and content-type preflight handling without mocks; the complete deployed Jest suite passes 29 tests across two suites.
- Review: Codex suggested creating tests for verifying that our HTTP endpoints work with our CORS policy.

## 2026-11-16: .gitignore, DEVELOPMENT-HANDOFF.md, docs/VERIFICATION.md (new file), scripts/package-source.py (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add a reproducible source-only ZIP packager with per-file SHA-256 manifest and verify all 149 archived source files, CRC integrity and runtime/output exclusions. Record final builds, 110 server/67 web local tests, 29 deployed tests, published Swagger and the visually checked PDF; preserve the explicit schedule override and leave the owner’s November 17/browser verification pending.
- Review: I also had codex write me a script to package everything without including non-version-controlled files (like node_modules etc.)

## 2026-11-18: docs/PERSISTENCE-PLAN.md (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Read the existing handoff, attribution history, server architecture, current GitHub PR state, persistence requirements, and course DAO/factory guidance; create a new persistence integration branch and draft an approval-gated implementation plan with storage/session/feed design, sequential review PRs, behavior-focused commit messages, verification, and attribution workflow. No implementation or deployment performed.
- Review: Docs update. I worked with codex on a plan for milestone 4A.

## 2026-11-18: docs/PERSISTENCE-PLAN.md, DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Record owner approval and the requirement to defer live AWS operations on this unconfigured device; refresh the handoff to the new integration branch, sequential PR workflow, completed prior integration, and first storage task. Preserve historical deployment evidence and completed attribution reviews.
- Review: More planning for milestone 4A.

## 2026-11-18: tweeter-server/src/dao/Records.ts (new file), tweeter-server/src/dao/UserDAO.ts (new file), tweeter-server/src/dao/SessionDAO.ts (new file), tweeter-server/src/dao/FollowDAO.ts (new file), tweeter-server/src/dao/StoryDAO.ts (new file), tweeter-server/src/dao/FeedDAO.ts (new file), tweeter-server/src/dao/ProfileImageDAO.ts (new file), tweeter-server/src/dao/DAOFactory.ts (new file), tweeter-server/src/dao/Errors.ts (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Define database-agnostic DAO and abstract factory contracts, server-only credential/session records, stable timeline identities, opaque page cursors, compensating image cleanup, and adapter-neutral errors. Keep existing runtime services unchanged.
- Review: I had codex create DAO interfaces for all necessary data as well as a DAO factory interface which will be implemented later.

## 2026-11-18: tweeter-server/src/dao/aws/DynamoErrors.ts (new file), tweeter-server/src/dao/aws/DynamoUserDAO.ts (new file), tweeter-server/src/dao/aws/DynamoSessionDAO.ts (new file), tweeter-server/test/dao/Accounts.test.ts (new file), tweeter-server/package.json, package-lock.json, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Install AWS SDK v3 dependencies and implement conditional account creation, consistent record reads, opaque session digests, TTL conversion, monotonic session refresh, logout deletion, and adapter-neutral failures. Verify eight offline Jest/ts-mockito cases, including expired/deleted/concurrently refreshed sessions; no AWS access used.
- Review: With the interfaces here, I had codex start working on AWS DynamoDB-specific implementations of those DAOs, starting just with User and Session (as well as some tests for those).

## 2026-11-18: tweeter-server/src/dao/aws/Pagination.ts (new file), tweeter-server/src/dao/aws/DynamoFollowDAO.ts (new file), tweeter-server/src/dao/aws/DynamoTimeline.ts (new file), tweeter-server/src/dao/aws/DynamoStoryDAO.ts (new file), tweeter-server/src/dao/aws/DynamoFeedDAO.ts (new file), tweeter-server/test/dao/Relationships.test.ts (new file), tweeter-server/test/dao/Timelines.test.ts (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add atomic relationship/count transactions, inverse-index paging, scope-bound validated cursors, immutable ordered status identities, conditional story writes, and idempotent feed batches with bounded jittered retries. Verify 19 offline Jest/ts-mockito cases covering transaction conflicts, pagination isolation, equal-time posts, batch limits, unprocessed-only retries, and exhaustion; server build passes. No live AWS integration performed.
- Review: I had codex implement the rest of the DAOs. The follow, story, feed, etc., DAOs shared similar pagination logic which I had codex extract into its own file.

## 2026-11-18: tweeter-server/src/dao/aws/S3ProfileImageDAO.ts (new file), tweeter-server/src/dao/aws/AwsDAOFactory.ts (new file), tweeter-server/test/dao/ImagesAndFactory.test.ts (new file), tweeter-server/template.json, tweeter-server/README.md, docs/PERSISTENCE-STORAGE.md (new file), DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Implement MIME/signature/size-checked profile-image uploads and compensating cleanup, reusable-client AWS factory/configuration, retained DynamoDB/S3 resources, inverse follow index, TTL and scoped Lambda permissions. Document access patterns, immutable IDs/cursors, retry limits, and owner-deferred live checks; keep existing services unwired. Verify 148 server tests, 67 web tests, all workspace builds, independent Node factory bundling/import, zero cfn-lint findings, and local SAM validation/build for fourteen functions. Rerun the 11 focused image/factory tests and server build after strengthening runtime MIME validation. Record SAM's nonfatal read-only metadata warnings; no credentials configured, AWS deployment or live integration performed.
- Review: We finished with the S3ProfileImageDAO and the aws concrete implementation of the dao factory. I'm having codex help me with authoring the SAM config as well for consistent deployment.

## 2026-11-18: DEVELOPMENT-HANDOFF.md, docs/PERSISTENCE-PLAN.md, docs/PERSISTENCE-STORAGE.md, tweeter-server/README.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Prepare a portable cross-machine restart handoff with exact branches/commits, open PR #12 review state, local verification evidence, dependency/tool restoration, existing AWS account/stack context, read-only identity/resource checks, deferred verification, and next-task gates. Record the owner's report that the takeover machine already has AWS CLI authentication, clarify that the prior deferral was environment-specific, and remove stale prior-integration task instructions. No AWS inspection, credentials setup, deployment, or new implementation performed.
- Review: docs update here; I had codex record the steps it took and improve existing docs for the project.

## 2026-11-18: tweeter-server/src/service/AuthorizationService.ts, tweeter-server/src/service/ServiceError.ts, tweeter-server/test/AuthorizationService.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Implement cryptographically random bearer-token issuance with stored SHA-256 digests, configurable sliding inactivity expiry, server-derived actors, logout deletion without refresh, and safe authorization errors. Verify default/overridden timeouts, expiry boundaries, missing sessions, refresh races, and activity/logout lifecycle with deterministic Jest and ts-mockito tests. No AWS calls or deployment.
- Review: I had codex create an authorization service which uses the SessionDAO alongside cryptographic hashing etc. to handle authorization.

## 2026-11-18: package-lock.json, tweeter-server/package.json, tweeter-server/src/dao/ProfileImageDAO.ts, tweeter-server/src/dao/aws/S3ProfileImageDAO.ts, tweeter-server/src/handler/ApiHandler.ts, tweeter-server/src/handler/FollowHandler.ts, tweeter-server/src/handler/FollowLambda.ts, tweeter-server/src/handler/GetFeedLambda.ts, tweeter-server/src/handler/GetFolloweeCountLambda.ts, tweeter-server/src/handler/GetFolloweesLambda.ts, tweeter-server/src/handler/GetFollowerCountLambda.ts, tweeter-server/src/handler/GetFollowersLambda.ts, tweeter-server/src/handler/GetStoryLambda.ts, tweeter-server/src/handler/GetUserLambda.ts, tweeter-server/src/handler/IsFollowerLambda.ts, tweeter-server/src/handler/LoginLambda.ts, tweeter-server/src/handler/LogoutLambda.ts, tweeter-server/src/handler/PostStatusLambda.ts, tweeter-server/src/handler/RegisterLambda.ts, tweeter-server/src/handler/Services.ts, tweeter-server/src/handler/StatusHandler.ts, tweeter-server/src/handler/UnfollowLambda.ts, tweeter-server/src/handler/UserHandler.ts, tweeter-server/src/service/AccountInput.ts, tweeter-server/src/service/FollowService.ts, tweeter-server/src/service/StatusService.ts, tweeter-server/src/service/UserService.ts, tweeter-server/test/AuthorizationApi.test.ts, tweeter-server/test/FollowService.test.ts, tweeter-server/test/StatusService.test.ts, tweeter-server/test/UserHandler.test.ts, tweeter-server/test/UserService.test.ts, tweeter-web/src/network/ClientCommunicator.ts, tweeter-web/test/network/UserApi.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Replace dummy accounts with bcryptjs credential verification, atomic registration and validated photos, recoverable sign-in failures, and conservative compensation for duplicate/ambiguous writes. Wire a shared AWS DAO factory at all fourteen Lambda entry points; authorize every authenticated operation, reject forged actors and private-feed access, preserve client HTTP status/messages, and add service/handler/client regressions. Verify all workspace builds, 233 server tests and 72 web tests. No live AWS requests or deployment.
- Review: This was a big but somewhat repetitive job, so I had codex create and authorization service and use it in our lambda handlers.

## 2026-11-18: DEVELOPMENT-HANDOFF.md, docs/ACCOUNTS-AND-SESSIONS.md, docs/PERSISTENCE-STORAGE.md, docs/api/README.md, tweeter-server/README.md, tweeter-server/template.json, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add the configurable SAM inactivity timeout, document expected account/authorization response codes, and grant registration only the additional user read needed for conflict reconciliation. Refresh the handoff, runtime/storage/API documentation, recovery limits, and review gates after confirming PR #12 merged. Verify zero cfn-lint 1.60.1 findings, SAM 1.173.0 basic validation and fourteen-function build, and offline managed Guard results identical to the integration baseline (13 pass, 14 skip, five fail). Record scope, tool revisions, historical deployed evidence, and deferred live verification accurately; no AWS resource changes or deployment.
- Review: This was largely a docs commit. I had codex review the last few commits and update documentation on what we're using e.g. for sessions, how we're authorizing, etc. I also had codex go through our SAM deployment template to account for the new error codes as well as active/persistent session + data in our endpoint descriptions.

## 2026-11-20: tweeter-server/src/dao/FollowDAO.ts, tweeter-server/src/dao/aws/DynamoFollowDAO.ts, tweeter-server/test/dao/Relationships.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Extend the database-agnostic relationship page contract with an alias continuation position while retaining opaque cursor support. Map domain aliases to owner/direction-scoped DynamoDB keys, reject ambiguous/invalid continuations, and cover consistent edge reads, both list directions, self-unfollow rejection, and transaction counter guards with offline Jest/ts-mockito checks. No AWS resource calls or deployment.
- Review: I had codex use a more specified page request type.

## 2026-11-20: tweeter-server/src/handler/FollowHandler.ts, tweeter-server/src/handler/Services.ts, tweeter-server/src/service/FollowService.ts, tweeter-server/test/AuthorizationApi.test.ts, tweeter-server/test/FollowHandler.test.ts, tweeter-server/test/FollowPagination.test.ts, tweeter-server/test/FollowService.test.ts, tweeter-shared/src/model/net/FollowApi.ts, tweeter-web/test/network/FollowApi.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Replace every FollowService FakeData operation with authenticated DAO-backed relationships, stored counts/status, atomic mutation delegation, fresh target count tuples, missing-user/self/conflict handling, and ordered public-profile hydration. Preserve presenter signatures and JSON cursor shape; test more-than-ten-item pagination in both directions through real handlers/services/adapters, continuation after a removed profile/edge, authorization, races/failures, HTTP/CORS, and client error status propagation. Verify all workspace builds, 282 server tests in 14 suites, and 76 web tests in eight suites. Tests isolate collaborators; no live DynamoDB or AWS resource verification/deployment.
- Review: Have codex change page size to between 1 and 100 and harden backend data validation. Also, having implemented the DynamoFollowService, I had codex use it in the server-side follow service.

## 2026-11-20: DEVELOPMENT-HANDOFF.md, docs/ACCOUNTS-AND-SESSIONS.md, docs/PERSISTENCE-STORAGE.md, docs/PERSISTENT-FOLLOWS.md, docs/api/README.md, tweeter-server/README.md, tweeter-server/template.json, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Document stored follow behavior, alias continuation, public-profile hydration, inverse-index eventual consistency, mutation/retry limits, and expected missing-user/conflict errors. Update source OpenAPI descriptions/page-size limits/404 schemas and refresh the handoff after confirming PR #13 merged, recording the pre-existing local main divergence without changing it. Verify cfn-lint 1.60.1 zero findings, SAM 1.173.0 basic validation and final fourteen-function build, all local API schema references, and offline scoped Guard results matching the fresh baseline (13 pass, 14 skip, five fail). Confirm unchanged IAM/storage definitions; retain historical deployed evidence and defer live checks/deployment to the approved final verification scope.
- Review: I had codex update the docs for the project.

## 2026-11-20: tweeter-server/src/dao/FeedDAO.ts, tweeter-server/src/dao/Records.ts, tweeter-server/src/dao/StatusIdentity.ts, tweeter-server/src/dao/StoryDAO.ts, tweeter-server/src/dao/aws/AwsDAOFactory.ts, tweeter-server/src/dao/aws/DynamoFeedDAO.ts, tweeter-server/src/dao/aws/DynamoFollowDAO.ts, tweeter-server/src/dao/aws/DynamoStoryDAO.ts, tweeter-server/src/dao/aws/DynamoTimeline.ts, tweeter-server/src/dao/aws/DynamoUserDAO.ts, tweeter-server/test/dao/Accounts.test.ts, tweeter-server/test/dao/PostingJournal.test.ts, tweeter-server/test/dao/Relationships.test.ts, tweeter-server/test/dao/Timelines.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Extend story/feed contracts with exact-ID continuation and a durable author-scoped posting journal. Atomically create the journal/story under an inbound relationship-version/count check, increment/read that version with follow mutations, and conditionally checkpoint delivery without resurrection or rollback. Exclude journal keys from public timeline queries; retain stable delivery IDs and factory abstractions. Verify offline storage tests for transaction inputs, journal isolation, invalid continuation, version readback, progress races and failures; production server build passes. No deployment or live item mutations.
- Review: I had codex implement the Story and Feed DAOs and write tests for them. I reviewed each line of code personally.

## 2026-11-20: tweeter-server/src/handler/Services.ts, tweeter-server/src/handler/StatusHandler.ts, tweeter-server/src/service/StatusService.ts, tweeter-server/test/AuthorizationApi.test.ts, tweeter-server/test/StatusHandler.test.ts, tweeter-server/test/StatusService.test.ts, tweeter-server/test/TimelineLifecycle.test.ts, tweeter-server/test/TimelinePagination.test.ts, tweeter-shared/src/model/domain/Status.ts, tweeter-shared/src/model/net/Dtos.ts, tweeter-shared/src/model/net/StatusApi.ts, tweeter-web/src/model.service/PostIntentStore.ts, tweeter-web/src/model.service/StatusService.ts, tweeter-web/test/network/PostIntentStore.test.ts, tweeter-web/test/network/StatusApi.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Replace remaining server FakeData with authenticated stories/precomputed feeds, server-derived post identity/profile/time, complete audience capture using strong edge reads and a transactional version check, bounded idempotent fanout and resumable checkpoints. Preserve presenter signatures while carrying persisted status IDs and stable posting request IDs through DTOs/handlers/client session storage. Add recovery, lost-response, reload, equal-time pagination, authorization, size/budget and follow-time lifecycle regressions. All workspace builds pass; 334 server tests in 17 suites and 83 web tests in nine suites pass. Tests isolate collaborators; no deployment or live item mutation.
- Review: With the necessary DAOs implemented, I had codex change the remaining server-side FakeData references with calls to DAO interfaces.

## 2026-11-20: DEVELOPMENT-HANDOFF.md, docs/PERSISTENCE-STORAGE.md, docs/PERSISTENT-FOLLOWS.md, docs/PERSISTENT-TIMELINES.md, docs/api/README.md, tweeter-server/README.md, tweeter-server/template.json, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Document exact status/posting IDs, transactional audience/version correctness, durable progress, partial visibility, caller-triggered recovery and synchronous/client-storage limits. Add only scoped posting journal/edge reads, checkpoint writes and the user condition-check permission, plus a 30-second posting timeout and coordinated OpenAPI contracts. Refresh handoff after PR #14 merged. Verify zero cfn-lint findings, SAM validation/fourteen-function build, valid OpenAPI references and unchanged scoped Guard baseline (13 pass, 14 skip, five fail). Using authorized read-only AWS MCP calls, confirm STS account 697589240884 and the expected UPDATE_COMPLETE dev stack/API with 45 resources and no persistence tables/bucket in that stack. No deployment, item write, role mutation or live lifecycle check.
- Review: I had codex update the relevant docs as well as the server SAM template.

## 2026-11-30: tweeter-web/integration/LiveFixture.ts (new file), tweeter-web/integration/DeployedApi.test.ts, tweeter-web/integration/HttpContract.test.ts, tweeter-web/jest.integration.config.cjs, tweeter-web/tsconfig.integration.json, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Replace historical dummy deployed assertions with uniquely scoped real account, image, credential, follow/count/page, persistent story/feed, retry, fresh-login and revocation checks through the actual client facade/service and public HTTP API. Cover all fourteen success/preflight/error routes, public DTO privacy, forged actors, follow-time delivery and image/post limits. All 29 deployed tests pass in two suites against the updated dev stack without mocks; integration TypeScript compilation passes. Keep transient posting retries bounded to 503 with a stable intent; preserve other unexpected failures.
- Review: I had codex first update our tests to account for the new data persistence layer. I reviewed each line of code personally.

## 2026-11-30: package.json, scripts/prepare-deployment.py (new file), scripts/setup-demo.cjs (new file), tweeter-web/scripts/setup-demo.ts (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add a credential-free deterministic fourteen-handler deployment packager and a repeatable scoped API demo with private mode-0600 credential state, resumable login/setup, stable post IDs, strong-edge reconciliation, bounded retries and pacing for small dev tables. Check complete five-item relationship/timeline page chains and exact counts, avoid shared resets and credential output, and pace/revoke setup sessions. Typechecking passes; the packager reproduces deployed ZIP/template hashes. After two earlier masked-error attempts, two consecutive complete demo runs pass with unchanged 27 followers, twelve followees and twelve story/feed items; consistent queries confirm twelve feed rows for all 27 recipients. No production runtime or capacity change in this commit.
- Review: In order to streamline demonstration (for testing etc.), I had codex create a reusable demo set-up script.

## 2026-11-30: DEVELOPMENT-HANDOFF.md, README.md, docs/ACCOUNTS-AND-SESSIONS.md, docs/PERSISTENCE-STORAGE.md, docs/PERSISTENT-FOLLOWS.md, docs/PERSISTENT-TIMELINES.md, docs/PERSISTENCE-VERIFICATION.md (new file), docs/VERIFICATION.md, docs/api/README.md, docs/api/tweeter-swagger.json, docs/diagrams/README.md, docs/diagrams/post-status-sequence.puml, output/pdf/post-status-sequence.pdf, tweeter-server/README.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Execute the approved existing-stack persistence deployment after identity/resource inspection, packaged change-set review and successful validation; record actual builds, 334 server/83 web/29 deployed tests, two successful repeatable demo runs, scoped session/expiry/logout/S3/equal-time/recovery probes, all-recipient feed reads and simulated IAM decisions with their limits. Publish/export the persistent API documentation, validate fourteen proxy methods/schema references, update the sequence source and visually inspect its regenerated PDF. Refresh stale deployment statements and review handoff, preserve owner attribution and November 17 notes verbatim, configure only the ignored local API URL, rebuild the web app, document earlier masked errors and unchanged Guard/audit limits, and retain an explicit pending owner browser checklist. Regenerate and inspect source packaging; no main changes, self-merge or submission.
- Review: I had codex go through and update the relevant files under `docs/` to be up to date with what we've been working on.

## 2026-11-30: tweeter-web/src/App.tsx, tweeter-web/src/components/item/Post.tsx, tweeter-web/src/components/item/Item.tsx, tweeter-web/src/components/appNavbar/AppNavbar.tsx, tweeter-web/src/presenter/UserNavigationPresenter.ts, tweeter-web/src/presenter/Auth/AppNavbarPresenter.ts, tweeter-web/test/presenter/AppNavbarPresenter.test.ts, tweeter-server/src/service/AccountInput.ts, tweeter-server/test/UserService.test.ts, AI-ATTRIBUTION.md, DEVELOPMENT-HANDOFF.md
- Tool: OpenAI Codex
- Task: Fix cross-user feed navigation by sending author and mention links to stories and keeping Feed tied to the signed-in account. Restore local login access after expired/revoked-session logout while preserving state on transient failures. Restrict new aliases to route-safe characters and add logout recovery regression coverage. Update handoff status for the new fix PR.
- Review: I noticed a few errors when running validation, so I worked with codex to create a plan to fix them. They were a navigation link error (links were going to the wrong place) and a bug with logouts not actually logging a user out. I also had codex restrict allowed characters in aliases.

## 2026-12-07: DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Rewrite and commit the stale development handoff as a self-contained instruction to resume milestone 4B from a single read-and-get-started prompt. Verify the current branch, preserved local build fix and six empty starter files; link the official course GitHub/specification, project semantics, performance guidance, design principles/commandments, DAO/Adapter, dependency inversion/Abstract Factory, SQS and testing instruction. Require concrete application of those principles, define the first tested delivery-boundary slice and sequential PR workflow, and record async durability/audience/test/deployment concerns and dated baseline evidence. Preserve all existing application scaffolds and owner reviews; documentation/reference validation only, with no application implementation, runtime tests, AWS changes or pushes.
- Review: I like having one place that explains how to pick up the 4B work and what the design and review constraints are. It keeps the current scaffolds intact and makes the next steps clear.

## 2026-12-07: docs/ASYNC-STATUS-PROCESSING.md (new file), tweeter-server/src/queue/PostWorkReference.ts (new file), tweeter-server/src/service/PostingDeliveryService.ts (new file), tweeter-server/src/handler/PostingWorkHandler.ts (new file), tweeter-server/src/service/StatusService.ts, tweeter-server/test/PostingDeliveryService.test.ts (new file), tweeter-server/test/PostingWorkHandler.test.ts (new file), tweeter-server/test/StatusService.test.ts, tweeter-server/test/AuthorizationApi.test.ts, DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Extract saved-audience delivery behind injected journal/feed contracts while retaining synchronous HTTP completion, content deduplication, budget and retry messages. Validate immutable author/request references, process every work record with retained failures, and test partial/ambiguous batches, lost checkpoint responses, duplicate retries, newer concurrent progress and invalid journals. Read required course guidance and document actual boundaries plus deferred acceptance/outbox, audience/chunking, queue infrastructure and performance work. All workspace builds, 380 server tests in nineteen suites, 84 web tests in nine suites and integration/demo typechecking pass. Refresh handoff for owner review and regenerate ignored source packaging. Preserve existing build-fix/handoff ancestors and owner reviews; no AWS changes, deployment or live/performance claims.
- Review: This made the delivery path easier to reason about. The HTTP request still completes synchronously for now, while duplicate work, partial batches and checkpoint failures stay visible and retryable. I reviewed the service and handler tests.

## 2026-12-07: DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Record open review PR #19 and implementation commit 150cff7 in the handoff after verifying its main base, preserved ancestors, empty check rollup and clean pushed branch. Retain the owner-review stop and next-slice constraints; regenerate source packaging for the final review head.
- Review: I checked that the handoff recorded PR #19 accurately, kept the owner review stop and pointed to the right next slice.

## 2026-12-08: DEVELOPMENT-HANDOFF.md, docs/ASYNC-STATUS-PROCESSING.md, package-lock.json, tweeter-server/package.json, tweeter-server/src/dao/Records.ts, tweeter-server/src/dao/PostingAcceptanceDAO.ts (new file), tweeter-server/src/dao/PostingOutboxDAO.ts (new file), tweeter-server/src/dao/aws/DynamoStoryDAO.ts, tweeter-server/src/dao/aws/DynamoPostingOutboxDAO.ts (new file), tweeter-server/src/queue/PostWorkQueue.ts (new file), tweeter-server/src/queue/aws/SqsPostWorkQueue.ts (new file), tweeter-server/src/service/PostingAcceptanceService.ts (new file), tweeter-server/src/service/PostingDispatchService.ts (new file), tweeter-server/test/PostingAcceptanceService.test.ts (new file), tweeter-server/test/PostingDispatchService.test.ts (new file), tweeter-server/test/PostingRecovery.test.ts (new file), tweeter-server/test/SqsPostWorkQueue.test.ts (new file), tweeter-server/test/dao/PostingOutbox.test.ts (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Verify owner-merged PR #19, publish the requested annotated milestone-4a tag at merge first parent 77945e5, and branch from merged main for the next review slice. Implement internal accepted receipts and an atomic version/count-checked story/journal/outbox write; retain legacy synchronous behavior and reject silent mode upgrades. Add known-partition bounded outbox queries, exact-reference retirement, injected dispatch with per-record failures, and the SDK v3 SQS reference-only adapter. Exercise crash-before-send, failed/ambiguous publication and failed deletion with fresh service instances and duplicate-safe saved-audience delivery. Consult AWS database/DynamoDB, messaging, serverless and SDK skills plus current official outbox/SQS guidance; document trust/access patterns, recovery requirements, audience limits and deferred production wiring. Clean dependency restore, all workspace builds, 424 server tests in 24 suites, 84 web tests in nine suites and integration/demo typechecking pass. Preserve owner work/reviews and update handoff/source packaging; no AWS resource mutation, deployment, live verification or performance claim.
- Review: This is the durable acceptance and recovery boundary we needed. I reviewed how the story, journal and outbox are committed together and how failed or ambiguous queue sends remain recoverable.

## 2026-12-08: DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Record verified open PR #20, its main base and implementation commit 9ae2cdd in the handoff; retain the owner-review stop, published milestone tag target and next-slice constraints. Regenerate final review source packaging and verify the pushed branch is clean.
- Review: I checked the PR #20 handoff and its continuation notes. It preserves the review gate and doesn’t claim the next slice is done.

## 2026-12-09: AI-ATTRIBUTION.md, DEVELOPMENT-HANDOFF.md, docs/ASYNC-STATUS-PROCESSING.md, tweeter-server/src/dao/FeedChunkDAO.ts (new file), tweeter-server/src/dao/PostingChunks.ts (new file), tweeter-server/src/dao/PostingPlanDAO.ts (new file), tweeter-server/src/dao/aws/DynamoFeedChunkDAO.ts (new file), tweeter-server/src/dao/aws/DynamoPostingPlanDAO.ts (new file), tweeter-server/src/handler/FeedChunkWorkHandler.ts (new file), tweeter-server/src/handler/PostingWorkHandler.ts, tweeter-server/src/handler/WorkRecords.ts (new file), tweeter-server/src/queue/FeedChunkQueue.ts (new file), tweeter-server/src/queue/FeedChunkReference.ts (new file), tweeter-server/src/queue/aws/SqsFeedChunkQueue.ts (new file), tweeter-server/src/queue/aws/SqsPostWorkQueue.ts, tweeter-server/src/queue/aws/SqsWorkPublisher.ts (new file), tweeter-server/src/service/FeedChunkDeliveryService.ts (new file), tweeter-server/src/service/PostingPlannerService.ts (new file), tweeter-server/test/ChunkedPosting.test.ts (new file), tweeter-server/test/FeedChunkWork.test.ts (new file), tweeter-server/test/dao/PostingChunks.test.ts (new file)
- Tool: OpenAI Codex
- Task: Resume after owner-merged PR #20 on a fresh main-based branch. Implement saved-audience planning into immutable 100-recipient chunks, validated second-queue references, confirmed-publication checkpoints and independent 25-recipient delivery progress. Preserve retained synchronous journal identity/audience and seed chunk offsets from its delivered prefix without resetting existing work. Share the actual duplicate transport record loop and SQS send policy while keeping services dependent on injected contracts. Test storage guards, unknown planning formats, races, budget stops, partial/uncertain writes, duplicate work, all-record failures and synthetic 10k coverage through both handlers. Refresh course requirements and current AWS conditional-write guidance, design/access-pattern notes and the handoff with the explicit remaining inline-acceptance bottleneck. All builds, 517 server tests in 27 suites, 84 web tests in nine suites and integration/demo typechecking pass; regenerate review source packaging. No API limit increase, production wiring, AWS resource mutation, deployment, live 10k fixture or performance claim.
- Review: This makes the large audience manageable by saving immutable chunks and checkpointing confirmed work. I reviewed how retries preserve the original audience and don’t skip or repeat delivery.

## 2026-12-09: DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Record verified open PR #21, its main base and implementation commit d57d4f2 in the handoff. Preserve the owner-review stop and next acceptance-snapshot task; regenerate final review source packaging and verify the pushed branch is clean.
- Review: I checked that the handoff records PR #21 and the remaining acceptance work correctly.

## 2026-12-09: DEVELOPMENT-HANDOFF.md, docs/ASYNC-STATUS-PROCESSING.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Recheck the current 4B specification/project behavior and open PR #21, then apply the owner-directed passoff-first scope revision. Replace the mandatory standalone snapshot roadmap and five-PR estimate with three end-to-end deliverables covering runtime, required fixture/integration test and measured live passoff verification, with a fourth only as contingency. Retain fast acceptance, follow-time correctness, existing useful recovery, explicit failures and the owner-review gate. Documentation-only change; no application code, tests, AWS state or deployment changed.
- Review: I wanted the plan to focus on what we need to demonstrate at passoff. This update keeps the three end-to-end deliverables and keeps the review gate in place.

## 2026-12-09: AI-ATTRIBUTION.md, DEVELOPMENT-HANDOFF.md, docs/ASYNC-RUNTIME.md (new file), docs/ASYNC-STATUS-PROCESSING.md, docs/api/README.md, package.json, scripts/migrate-audiences.cjs (new file), scripts/prepare-deployment.py, tweeter-server/README.md, tweeter-server/src/admin/MigrateAudienceHistory.ts (new file), tweeter-server/src/dao/AsyncPostingDAO.ts (new file), tweeter-server/src/dao/Records.ts, tweeter-server/src/dao/aws/AwsDAOFactory.ts, tweeter-server/src/dao/aws/DynamoAsyncPostingDAO.ts (new file), tweeter-server/src/dao/aws/DynamoAudienceHistoryDAO.ts (new file), tweeter-server/src/dao/aws/DynamoFollowDAO.ts, tweeter-server/src/dao/aws/DynamoUserDAO.ts, tweeter-server/src/handler/DeliverFeedChunkLambda.ts (new file), tweeter-server/src/handler/DispatchOutboxLambda.ts (new file), tweeter-server/src/handler/OutboxStreamHandler.ts (new file), tweeter-server/src/handler/PlanPostingLambda.ts (new file), tweeter-server/src/handler/QueueRuntime.ts (new file), tweeter-server/src/handler/Services.ts, tweeter-server/src/handler/SweepOutboxLambda.ts (new file), tweeter-server/src/handler/Workers.ts (new file), tweeter-server/src/service/AsyncPostService.ts (new file), tweeter-server/src/service/HistoryPostingPlannerService.ts (new file), tweeter-server/src/service/PostingDispatchService.ts, tweeter-server/src/service/PostingInput.ts (new file), tweeter-server/src/service/StatusService.ts, tweeter-server/src/service/UserService.ts, tweeter-server/template.json, tweeter-server/test/AsyncRecovery.test.ts (new file), tweeter-server/test/AsyncRuntime.test.ts (new file), tweeter-server/test/AudienceMigration.test.ts (new file), tweeter-server/test/FollowPagination.test.ts, tweeter-server/test/dao/AsyncRuntimeStorage.test.ts (new file), tweeter-server/test/dao/Relationships.test.ts
- Tool: OpenAI Codex
- Task: Implement the passoff-focused asynchronous runtime after PR #21 merged: constant-size history-version/count acceptance, atomic follow membership intervals, deterministic as-of-version planning and both real queue workers. Wire filtered stream dispatch, scheduled durable outbox recovery, encrypted retained queues/DLQs, partial failure responses, bounded event-source concurrency, scoped IAM, worker logs/alarms and eighteen-handler packaging. Add explicit-author history backfill with account/region/stack guards and rollout controls; preserve retained inline journal recovery, authentication, DTO privacy and stable IDs. Share posting input checks and require every relationship adapter to write history. Verify all builds, 553 server tests in 31 suites, 84 web tests in nine suites, integration/demo typechecking, SAM lint/eighteen-function build and offline packaging. Run IAM Policy Autopilot 0.4.0 and owner-approved temporary Guard checks (current 18 pass/10 fail/14 skip vs baseline 14/6/22); document findings without a compliance-pass claim. Read-only AWS MCP checks verify the existing dev stack and concurrency quota 10; remove incompatible reserved allocations and retain SQS caps. Refresh design/runbook/API-source notes/handoff and source packaging. No AWS mutation, migration execution, deployment, live fixture/performance claim, quota request, self-merge or submission.
- Review: This is the full asynchronous runtime: fast durable acceptance, follow-time membership, two queue stages, workers and independent recovery. I reviewed the deployment and migration safeguards, and I appreciate that the Guard findings and the absence of live performance evidence are stated honestly.

## 2026-12-09: DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Record verified open PR #22 and implementation commit b83c5cb in the handoff, preserving the rollout gate, actual local/security/AWS-read evidence and the remaining fixture/testing then live verification PRs. Regenerate final source packaging and verify the pushed branch is clean. No deployment or self-merge.
- Review: I checked the PR #22 handoff and it clearly describes the next fixture and live verification work.

## 2026-12-10: tweeter-web/src/presenter/PostStatusPresenter.ts, tweeter-web/test/presenter/PostStatusPresenter.test.ts, tweeter-web/integration/PostStatusPresenter.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add an injectable real status service for the presenter integration boundary, intentionally align the success toast with Successfully Posted!, and verify login, observer cleanup, exact stored identity/profile/content/time and repeat story reads through the real facade. Preserve failure regressions. Four focused presenter unit tests and integration TypeScript compilation pass; the live test has not run yet.
- Review: The presenter test now checks the actual user flow and the saved story details. I ran it against the deployed API; it logged in, posted through the presenter, saw the success message and retrieved the saved status successfully.

## 2026-12-10: tweeter-web/integration/AsyncState.ts, tweeter-web/integration/LiveFixture.ts, tweeter-web/integration/DeployedApi.test.ts, tweeter-web/jest.integration.config.cjs, tweeter-web/test/network/AsyncState.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Adapt deployed timeline regressions to bounded asynchronous convergence for every scoped follower, verify full DTO equality and exact descending IDs across all pages, and wait for a remaining follower before checking unfollow exclusion. Add bounded polling including stalled reads and immediate unexpected-error propagation. Ten focused offline tests and integration TypeScript compilation pass; no live or latency claim.
- Review: These checks handle eventual delivery without hiding missing or unexpected results. I reviewed the bounded polling and the exact DTO and ordering assertions.

## 2026-12-10: tweeter-web/scripts/load-fixture/FixtureState.ts, tweeter-web/test/fixture/FixtureState.test.ts, tweeter-web/jest.fixture.config.cjs, tweeter-web/package.json, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Save generated scoped credentials before any remote fixture mutation and atomically checkpoint progress in private owner-only files. Reject API/scope/count reuse, corrupt state, public permissions and symlinks. Add a dedicated offline Node test command without changing browser test assumptions. Ten fixture state tests and integration TypeScript compilation pass; no remote seed has run.
- Review: I like that the fixture credentials are saved privately before setup starts and that the state file prevents accidentally mixing scopes or APIs.

## 2026-12-10: tweeter-web/scripts/load-fixture/SeedFixture.ts, tweeter-web/test/fixture/SeedFixture.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Implement paced sequential owned-account setup with configurable per-run limits, checkpoint resumption, bounded transient retries, strong-edge reconciliation after uncertain writes and cleanup of setup sessions. Let deployed application transactions maintain hashed accounts, stored counts, relationship versions and history; never directly seed AWS-shaped rows or overwrite collisions. Verify every expected follower through complete duplicate-free pages and exact author/member counts. Fifteen offline fixture tests include a full synthetic 10000-follower run and rerun, lost acknowledgements, interrupted checkpoints, collisions and corrupt pagination; integration types pass. No live seed or performance result.
- Review: The setup goes through the real application APIs and verifies the complete follower list. I reviewed the resume and retry behavior so it doesn’t reset data or take over accounts it doesn’t own.

## 2026-12-10: package.json, scripts/setup-load-fixture.cjs, tweeter-web/scripts/setup-load-fixture.ts, tweeter-web/test/fixture/FixtureCommand.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add the bundled fixture:setup command with explicit history-writer prerequisite, scoped run limits and pacing, private state outside the checkout, one-runner lock, request timeouts and credential-safe output. Smoke-test the bundled command over local HTTP through the real facade, partial completion and reruns, readiness/checkout/lock rejection and private state output. Seventeen offline fixture tests and integration types pass; command help works. No AWS resources, capacity or live fixture data changed.
- Review: This gives us a repeatable setup command with private state and bounded work. I reviewed the refusal cases and the local HTTP smoke test; it keeps AWS changes out of fixture setup.

## 2026-12-10: DEVELOPMENT-HANDOFF.md, README.md, docs/ASYNC-STATUS-PROCESSING.md, docs/LOAD-FIXTURE.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Document guarded 10k setup, private state and stale-lock recovery, request pacing, exact graph verification and source-versus-live limits. Update the handoff and course design rationale for the fixture/testing slice after owner-merged PR #22 and the preserved-date history rewrite. Record passing shared/server/web builds, integration/script types, 553 server tests, 94 web tests, 17 offline fixture tests and all 30 real deployed tests including the presenter. AWS MCP read-only checks confirm the old fourteen-function December 2 deployment; public tests created only scoped test data. No async deployment, migration, capacity change, live 10k fixture or latency claim. Preserve owner attribution reviews and leave final rollout/measurement as the next owner-directed PR.
- Review: These docs explain how to create and verify the fixture without confusing offline coverage with a live 10K result. I reviewed the security and capacity notes too.

## 2026-12-10: DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Record verified open PR #23 against main and the two-to-six-file commit sizes. Preserve the owner-review gate, passing validation and explicit next controlled rollout/measurement task; regenerate final source packaging. No runtime, test data or deployment changes in this documentation commit.
- Review: I checked that the handoff records PR #23 and the planned rollout accurately.

## 2026-12-10: tweeter-web/scripts/load-fixture/SeedFixture.ts, tweeter-web/scripts/setup-load-fixture.ts, tweeter-web/test/fixture/SeedFixture.test.ts, docs/LOAD-FIXTURE.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add opt-in fixture concurrency from one to four member operations under the verified ten-Lambda quota, settle batches before reporting failure and persist only a contiguous successful prefix. Reconcile later completed siblings on resume and retry bounded follow version conflicts after strong-edge checks. Preserve sequential defaults and operator capacity review. Nineteen offline fixture tests and integration/script types pass, including concurrent failure/resumption and version conflicts.
- Review: The optional concurrency should make fixture setup faster while preserving safe checkpoints. I reviewed that sequential setup remains the default and failed batches can resume without skipping members.

## 2026-12-10: tweeter-server/template.json, tweeter-server/test/QueuePolicy.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Fix the live cutover failure where SQS rejected a shared policy statement containing five queue ARNs. Bind one TLS-only denial policy to each work/DLQ queue, preserving denial semantics and scoped grants. Add a regression for the live single-resource policy constraint. Focused Jest, SAM lint and offline transform pass; Guard remains 18 pass, 10 fail, 14 skip with no new rule categories. The first change set rolled back without replacing tables; graph writers remain paused for the corrected cutover.
- Review: The queue policy fix matches the SQS restriction we hit in the live cutover. Each queue now has its own TLS-only policy, with a regression test for that failure.

## 2026-12-10: package.json, scripts/measure-load.cjs, tweeter-web/scripts/measure-load.ts, tweeter-web/scripts/load-fixture/ObserveDelivery.ts, tweeter-web/test/fixture/ObserveDelivery.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add a reproducible timed harness that sends exactly one real HTTP posting request, validates the accepted history journal, and observes every known recipient key using bounded consistent BatchGet reads. Check exact saved identity/content/profile, keep missing and unprocessed keys unconfirmed, report deadlines and conservative JSON item-size bounds, and measure real authenticated feed pages separately. Guard table account/region/provisioned capacity and full stored audience membership; keep credentials in private state only. Twenty-seven offline fixture tests and integration/script types pass, including complete synthetic 10k row coverage, partial reads, invalid rows and storage failures. Live results remain pending.
- Review: This gives us a real measurement instead of inferring latency from queue state. I reviewed the one-request timing, exact 10K observation and feed-page checks; the harness keeps incomplete observations from looking like passes.

## 2026-12-10: DEVELOPMENT-HANDOFF.md, docs/ASYNC-VERIFICATION.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Record verified preflight, current cutover change set, the resolved SQS policy failure and rollback, paused graph writers and prior unreserved state, bounded capacity requiring restoration, and the explicit retained-author inventory. Document the timed measurement contract and pending real evidence without claiming deployment or passoff completion. Update the handoff so interrupted work resumes from actual stack state; preserve owner reviews.
- Review: This records what the rollout actually did, including the rollback and paused writers. I reviewed it to make sure the earlier preflight notes don’t imply the runtime was already deployed.

## 2026-12-10: tweeter-web/scripts/load-fixture/SeedFixture.ts, tweeter-web/test/fixture/SeedFixture.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Use direct registration for new owned fixture members after live CloudWatch data showed roughly three seconds each for the previous login and registration calls at 256 MiB. Reconcile uncertain registration outcomes with login on retry and require credential ownership on alias conflicts; preserve foreign accounts, private state and interrupted checkpoints. Twenty-seven fixture tests and integration/script types pass. Temporary authentication memory was raised separately for live setup and must return to 256 MiB after verification.
- Review: This removes the extra login step for new fixture accounts while still reconciling uncertain registrations and protecting accounts that aren’t ours. I reviewed the retry and ownership checks.

## 2026-12-10: tweeter-web/scripts/load-fixture/SeedFixture.ts, tweeter-web/scripts/setup-load-fixture.ts, tweeter-web/test/fixture/SeedFixture.test.ts, tweeter-web/test/fixture/FixtureCommand.test.ts, docs/LOAD-FIXTURE.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: After live setup reached only about seventy members per minute, permit opt-in concurrency up to eight under the verified account quota of ten only after operator-confirmed queue drain and with load posting stopped. Expose bounded retry delay tuning for provisioned setup capacity while preserving sequential/five-second defaults, full-batch settlement, ownership checks and contiguous checkpoints. Full synthetic 10k setup now runs at eight-way concurrency; all twenty-seven fixture tests and script types pass. The prior live runner was stopped at its private checkpoint for safe reconciliation on resume; no account or graph data was reset.
- Review: This gives us an opt-in faster fixture setup without changing the safe defaults. I reviewed the queue-drain requirement, full-batch handling and checkpoint logic.

## 2026-12-10: docs/api/README.md, docs/api/tweeter-swagger.json, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Publish API Gateway documentation snapshot 2026-12-10-asynchronous-api to dev after discovering the old stage snapshot overrode already-current source descriptions. Save the actual fourteen-route Swagger export with deployed proxy integrations and update durable acceptance, versioned follow membership, independent recovery and preserved legacy semantics. Verify all fourteen described POST operations and proxy integration types; DTO shapes are unchanged. No runtime or data changes in this documentation commit.
- Review: The API export now matches the deployed async behavior and still documents the existing DTOs. I reviewed the fourteen routes and their proxy integrations.

## 2026-12-10: docs/diagrams/README.md, docs/diagrams/post-status-sequence.puml, output/pdf/post-status-sequence.pdf, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Update the editable PlantUML and matching vector PDF to show input authorization/validation, constant-size version/count/readiness acceptance, atomic story/journal/outbox commit, independent stream/sweep plus two-queue delivery, and Successfully Posted! after durable acceptance. Preserve exact retry identity and omitted legacy-path notes. Wrap labels, regenerate through the pinned compatible renderer and visually inspect the final PNG for clipping, overlap, warnings and readable zoomed labels.
- Review: The updated diagram now shows the durable acceptance and the independent queue/recovery flow. I reviewed the generated PDF and the labels are readable.

## 2026-12-10: tweeter-server/template.json, docs/ASYNC-VERIFICATION.md, DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: An isolated real history-mode post acknowledged in 1430ms at 256 MiB, exceeding the one-second target. Allocate 1024 MiB to PostStatusFunction for cold SDK/session/acceptance CPU without changing its protocol or moving fanout into HTTP. SAM lint and scoped Guard remain unchanged. Update the rollout record/handoff with completed eighteen-function deployment, 25-author/77-membership migration, resumed writers, passing live async tests, current fixture checkpoint and required temporary-resource restoration. Record the inconclusive first forced-recovery attempt and unavailable browser honestly; tuned cold/warm performance is still pending.
- Review: Increasing PostStatusFunction memory addressed the cold-start CPU miss without moving fanout into the request. I reviewed the deployment evidence and the notes about temporary capacity and the still-pending tuned measurements at that point.

## 2026-12-10: tweeter-web/scripts/measure-load.ts, tweeter-web/scripts/load-fixture/DrainQueues.ts, tweeter-web/test/fixture/DrainQueues.test.ts, docs/ASYNC-VERIFICATION.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Require consecutive empty work-queue snapshots before each timed run, preserve deadline/invalid-observation failures and report queue waits separately. Match an author opening the feed before posting without invoking PostStatus as a warmup, record the actual Node runtime and validate that timed private-feed pages expose the accepted post with exact descending IDs. Thirty-one offline fixture tests and script types pass, including in-flight/delayed work, missing queue attributes and bounded drain failure. Measurements still use one unretried posting request and every expected feed row.
- Review: The harness now waits for drained queues and records the real request context and page timings. I reviewed the bounded failure cases so timeouts don’t become false passes.

## 2026-12-10: docs/ASYNC-VERIFICATION.md, DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Record deployed posting CPU measurements, successful controlled after-logout recovery, restored triggers and scoped IAM simulation evidence.
- Review: These notes capture the recovery probe and the IAM simulation results with their limits. I checked that they distinguish the actual deployed recovery from the inconclusive first attempt.

## 2026-12-10: docs/ASYNC-RUNTIME.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Update the runtime guide to point to the deployed December 10 rollout and distinguish historical preflight observations from current state.
- Review: This brings the runtime guide in line with the December 10 deployment and clearly separates old preflight observations from current state.

## 2026-12-10: docs/ASYNC-VERIFICATION.md, docs/LOAD-FIXTURE.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Record all 10000 public-API-created follower accounts, complete graph verification, history metadata and explicit temporary observation capacity.
- Review: The fixture record now confirms the full 10,000-member graph through the public API and reports the temporary observation capacity. That gives the measurement a known, verified recipient set.

## 2026-12-10: tweeter-server/src/dao/aws/DynamoFeedDAO.ts, tweeter-server/test/dao/Timelines.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Fix the real sustained 100-WCU failure by treating fully throttled BatchWrite errors like unprocessed keys, with capped jittered backoff and bounded exhaustion; retain permanent failure handling.
- Review: This handles full DynamoDB throttling as a retryable batch outcome, while keeping retries bounded and permanent errors visible. I reviewed the regression coverage for both cases.

## 2026-12-10: docs/ASYNC-VERIFICATION.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Document the failed fifth 10k run, six partial SQS retries, later exact recovery and the tested correction without treating eventual delivery as a latency pass.
- Review: This is a useful record of the failed run and the correction. It doesn’t count eventual recovery as meeting the 120-second requirement.

## 2026-12-10: tweeter-web/scripts/measure-load.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Preserve each accepted request identity and unretried acknowledgement timing before observation, so an instrument failure cannot erase the accepted-post evidence or imply a delivery pass.
- Review: This preserves the accepted post and its single-request acknowledgement time even if observation fails later. I reviewed that separation so a partial report can’t be mistaken for a delivery pass.

## 2026-12-10: tweeter-server/src/dao/PacedFeedDAO.ts, tweeter-server/src/handler/Workers.ts, tweeter-server/test/PacedFeedDAO.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add an injected feed adapter that paces conservative per-item UTF-8 write-unit costs at 50 WCUs per worker, matching two consumers to the course 100-WCU ceiling, subtracts write time and preserves retries and feed reads.
- Review: The pacing adapter gives each worker a bounded share of the feed write budget and accounts for the actual write time. I reviewed that retries remain intact and feed reads are unaffected.

## 2026-12-10: tweeter-web/scripts/load-fixture/ObserveDelivery.ts, tweeter-web/test/fixture/ObserveDelivery.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Settle bounded observation reads and retain confirmed rows when a sibling read reaches the overall timeout, while still surfacing earlier aborts and permanent storage failures.
- Review: This keeps already-confirmed rows when another bounded read times out, while still surfacing real storage failures. I reviewed the partial-observation cases.

## 2026-12-10: tweeter-server/template.json, tweeter-server/test/PacedFeedDAO.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Use ten sequential chunk references per SQS invocation to remove measured inter-invocation polling overhead while retaining two consumers, 50-WCU per-consumer pacing, partial failures and a verified invocation-time reserve.
- Review: The larger batch lets one worker use its invocation time more efficiently without increasing the WCU budget. I reviewed the timeout reserve and partial-record failure handling.

## 2026-12-10: tweeter-server/src/handler/Workers.ts, tweeter-server/template.json, tweeter-server/test/PacedFeedDAO.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Use five consumers paced at 20 WCUs/s each, five sequential references per invocation, and a 45-second timeout with sixfold queue visibility, keeping aggregate demand at 100 while reducing measured polling gaps and balancing work within the account concurrency quota of 10.
- Review: This balances the available 100 WCUs across five workers and reduces the gaps between queue invocations. I reviewed the timeout, visibility and concurrency settings together.

## 2026-12-10: tweeter-server/template.json, docs/ASYNC-RUNTIME.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Align runtime and CloudFormation context with five paced feed consumers, five-reference batches, the 45-second invocation budget and sixfold visibility; retain the small account concurrency constraint.
- Review: The runtime documentation now matches the five-worker configuration and its invocation limits. I reviewed the queue visibility and account quota notes.

## 2026-12-10: DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Replace the stale pre-rollout task with the passoff entry point, local startup and deliverable locations.
- Review: The handoff is now a practical passoff starting point with the local run command and deliverable locations. I checked that it points to the current verification evidence.

## 2026-12-10: tweeter-server/src/service/HistoryPostingPlannerService.ts, tweeter-server/src/queue/FeedChunkQueue.ts, tweeter-server/src/queue/aws/SqsFeedChunkQueue.ts, tweeter-server/src/queue/aws/SqsWorkPublisher.ts, tweeter-server/test/AsyncRuntime.test.ts, tweeter-server/test/AsyncRecovery.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Spread the 10000-recipient audience over 100 seconds using standard SQS message delays, with stable timing across retries.
- Review: Scheduling the chunks across the first 100 seconds lets the feed workers use the available budget while preserving timing across retries. I reviewed the message delay and recovery tests.

## 2026-12-10: tweeter-server/src/handler/Workers.ts, tweeter-server/test/PacedFeedDAO.test.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Process ready chunks when peers are idle, preserving per-item pacing and bounded retries.
- Review: This lets an invocation take ready work when a peer has nothing available, while preserving per-item pacing and bounded retries. I reviewed the worker regression tests.

## 2026-12-10: Makefile, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Provide make m4b-tests for the real login, presenter post, notification and persisted story checks.
- Review: This gives us one command for the required real presenter integration test. I ran it; the test passed against the deployed API and verified the success notification and persisted story.

## 2026-12-11: README.md, docs/README.md, docs/PERSISTENT-TIMELINES.md, tweeter-server/README.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Refresh the project and server READMEs with current setup and async posting behavior, add a documentation index, and mark the timeline implementation notes as historical against the deployed runtime.
- Review: TODO
