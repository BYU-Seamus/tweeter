# AI attribution log

Entries record Codex contributions. Human review remains TODO until completed by the project owner. Changed TypeScript files also start with `// AI-assisted: see AI-ATTRIBUTION.md`, per the updated project guidance.

## 2026-11-15: package.json, package-lock.json, .gitignore, tweeter-server/package.json (new file), tweeter-server/tsconfig.json (new file), tweeter-server/build.cjs (new file), tweeter-server/src/index.ts (new file), AI-ATTRIBUTION.md (new file)
- Tool: OpenAI Codex
- Task: Add the server workspace and a build that bundles shared dependencies into separate Lambda entry points.
- Review: TODO

## 2026-11-15: tweeter-shared/src/model/net/Dtos.ts (new file), tweeter-shared/src/model/net/UserApi.ts (new file), tweeter-shared/src/index.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Define explicit network DTO conversions and user request/response contracts while preserving local-storage formats.
- Review: TODO

## 2026-11-15: tweeter-web/src/network/ClientCommunicator.ts (new file), tweeter-web/src/network/ServerFacade.ts (new file), tweeter-web/vite.config.ts, tweeter-web/.env.example (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add JSON POST transport with HTTP/application error handling, an injectable facade foundation, and Vite API URL configuration compatible with Jest.
- Review: TODO

## 2026-11-15: tweeter-server/template.json (new file), tweeter-server/samconfig.toml (new file), tweeter-server/README.md (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Prepare a regional SAM API foundation with CORS gateway errors, isolated deployment settings, and build/configuration instructions. No attribution marker was added to the template per the user's source-code attribution preference.
- Review: TODO

## 2026-11-15: tweeter-server/src/service/UserService.ts (new file), tweeter-server/src/handler/UserHandler.ts (new file), tweeter-server/src/handler/LoginLambda.ts (new file), tweeter-server/src/handler/RegisterLambda.ts (new file), tweeter-server/src/handler/LogoutLambda.ts (new file), tweeter-server/src/handler/GetUserLambda.ts (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Move dummy user behavior into server services and add four thin Lambda entry points with shared JSON validation, DTO conversion, and CORS error responses.
- Review: TODO

## 2026-11-15: tweeter-server/template.json, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Connect the four user Lambdas to documented POST routes with declared success and error responses.
- Review: TODO

## 2026-11-15: tweeter-web/src/network/ServerFacade.ts, tweeter-web/src/model.service/UserService.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Route all four client user operations through the facade, encode registration images, and reconstruct domain objects without changing presenter-facing signatures.
- Review: TODO

## 2026-11-15: tweeter-server/test/user.test.cjs (new file), tweeter-web/test/network/UserApi.test.ts (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add focused checks for domain reconstruction, image encoding, user handler results, malformed input, and transport/server errors.
- Review: TODO

## 2026-11-15: tweeter-server/template.json, tweeter-server/samconfig.toml, tweeter-server/README.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add explicit Swagger Lambda proxy integrations after AWS rejected methods without integrations. Use the new tweeter-users-dev stack because the original attempt rolled back; clarify SAM configuration-path handling.
- Review: TODO

## 2026-11-15: tweeter-web/src/network/ClientCommunicator.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Reject null and non-object JSON responses with a meaningful transport error.
- Review: TODO

## 2026-11-15: DEVELOPMENT-HANDOFF.md (new file), tweeter-web/.env.local (new ignored local file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Record deployed configuration, verification evidence, limitations and the next two sessions' work; configure the local web client to use the deployed user API. Keep local environment configuration out of git.
- Review: TODO

## 2026-11-15: DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Correct the handoff to reflect pending feature PR review, preserve the previous merged state on a backup branch, and restore the integration base so both feature groups can be reviewed before merging.
- Review: TODO

## 2026-11-15: tweeter-server/src/index.ts, tweeter-shared/src/index.ts, tweeter-shared/src/model/net/Dtos.ts, tweeter-shared/src/model/net/UserApi.ts, tweeter-web/src/network/ClientCommunicator.ts, tweeter-web/src/network/ServerFacade.ts, tweeter-web/vite.config.ts, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Add the requested attribution header to every TypeScript file introduced or modified by the API foundation and update the attribution policy.
- Review: TODO

## 2026-11-15: tweeter-server/src/handler/GetUserLambda.ts, tweeter-server/src/handler/LoginLambda.ts, tweeter-server/src/handler/LogoutLambda.ts, tweeter-server/src/handler/RegisterLambda.ts, tweeter-server/src/handler/UserHandler.ts, tweeter-server/src/service/UserService.ts, tweeter-web/src/model.service/UserService.ts, tweeter-web/test/network/UserApi.test.ts, tweeter-web/src/network/ServerFacade.ts, DEVELOPMENT-HANDOFF.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Carry foundation attribution headers into the dependent user API branch, preserve its facade methods during merge, add headers to the remaining changed TypeScript files, and update handoff guidance.
- Review: TODO

## 2026-11-15: tweeter-server/package.json, package-lock.json, tweeter-server/tsconfig.test.json (new file), tweeter-server/test/user.test.cjs (deleted file), tweeter-server/test/UserHandler.test.ts (new file), tweeter-server/test/UserService.test.ts (new file), tweeter-server/test/Dto.test.ts (new file), AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Replace Node's CommonJS server tests with TypeScript Jest suites. Use ts-mockito to isolate handler/service interactions, retain real dummy-service and DTO behavior checks, and configure test-only TypeScript compilation without changing production builds.
- Review: TODO

## 2026-11-15: tweeter-server/README.md, AI-ATTRIBUTION.md
- Tool: OpenAI Codex
- Task: Document the server Jest command, ts-mockito's role, local-only test scope, and separate production build verification.
- Review: TODO
