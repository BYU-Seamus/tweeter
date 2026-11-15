# AI attribution

Codex was asked to implement Milestone 3 after an approved plan and prepare teaching
materials. Generated work must be reviewed and understood before submission.
`Review: TODO` means student review is pending; agent checks do not substitute for it.
No student review, multi-day development, or submission is claimed by this log.
Entries below use the actual UTC execution date for each bounded task (local Mountain time may be the previous date).

## 2026-11-15: docs/milestone-3/PLAN.md
- Tool: OpenAI Codex
- Task: docs: record milestone 3 plan and start AI attribution log
- Review: TODO (student review pending)

## 2026-11-15: tweeter-shared/src/model/dto/DomainDto.ts, tweeter-shared/src/model/domain/User.ts, tweeter-shared/src/model/domain/Status.ts, tweeter-shared/src/model/domain/AuthToken.ts, tweeter-shared/src/index.ts
- Tool: OpenAI Codex
- Task: feat: add explicit DTO conversions for users statuses and auth tokens
- Review: TODO (student review pending)

## 2026-11-15: tweeter-shared/src/model/net/Endpoints.ts (new file), tweeter-shared/src/model/net/TweeterRequest.ts (new file), tweeter-shared/src/model/net/TweeterResponse.ts (new file), tweeter-shared/src/index.ts
- Tool: OpenAI Codex
- Task: feat: define shared request response and endpoint contracts
- Review: TODO (student review pending)

## 2026-11-15: package.json, package-lock.json, tweeter-server/package.json, tweeter-server/tsconfig.json, tweeter-server/src/lambda.ts, .gitignore
- Tool: OpenAI Codex
- Task: feat: add the tweeter-server workspace and bundled Lambda build
- Review: TODO (student review pending)

## 2026-11-15: tweeter-server/src/handler/Validation.ts, tweeter-server/src/handler/UserHandlers.ts, tweeter-server/src/service/UserService.ts, tweeter-server/src/lambda.ts
- Tool: OpenAI Codex
- Task: feat: validate Lambda requests and delegate user operations to server services
- Review: TODO (student review pending)

## 2026-11-15: tweeter-server/src/service/FollowService.ts, tweeter-server/src/handler/FollowHandlers.ts, tweeter-server/src/lambda.ts
- Tool: OpenAI Codex
- Task: feat: implement paginated follow and count Lambda operations
- Review: TODO (student review pending)

## 2026-11-15: tweeter-server/src/service/StatusService.ts, tweeter-server/src/handler/StatusHandlers.ts, tweeter-server/src/lambda.ts
- Tool: OpenAI Codex
- Task: feat: implement feed story and post status Lambda operations
- Review: TODO (student review pending)

## 2026-11-15: tweeter-web/src/network/ClientCommunicator.ts, tweeter-web/src/network/ServerConfig.ts
- Tool: OpenAI Codex
- Task: feat: add JSON transport with explicit network and server error handling
- Review: TODO (student review pending)

## 2026-11-15: tweeter-web/src/network/ServerFacade.ts
- Tool: OpenAI Codex
- Task: feat: add server facade methods for user and session requests
- Review: TODO (student review pending)

## 2026-11-15: tweeter-web/src/network/ServerFacade.ts
- Tool: OpenAI Codex
- Task: feat: add follow pagination count and relationship facade methods
- Review: TODO (student review pending)

## 2026-11-15: tweeter-web/src/network/ServerFacade.ts
- Tool: OpenAI Codex
- Task: feat: reconstruct feed and story domain objects in the server facade
- Review: TODO (student review pending)

## 2026-11-15: tweeter-web/src/model.service/UserService.ts, tweeter-web/src/model.service/FollowService.ts, tweeter-web/src/model.service/StatusService.ts, tweeter-web/src/index.tsx, tweeter-web/.env.example
- Tool: OpenAI Codex
- Task: refactor: route every client service through the network facade
- Review: TODO (student review pending)

## 2026-11-15: tweeter-server/scripts/generate-template.py, tweeter-server/template.yaml
- Tool: OpenAI Codex
- Task: feat: define 14 documented REST API integrations and scoped Lambda resources
- Review: TODO (student review pending)

## 2026-11-15: tweeter-server/scripts/package.py, tweeter-server/scripts/deploy.sh
- Tool: OpenAI Codex
- Task: build: package self-contained Lambda code and automate SAM deployment
- Review: TODO (student review pending)

## 2026-11-15: tweeter-server/test/Handlers.test.ts
- Tool: OpenAI Codex
- Task: test: verify handler validation DTO reconstruction and pagination boundaries
- Review: TODO (student review pending)

## 2026-11-15: tweeter-web/test/network/ClientCommunicator.test.ts
- Tool: OpenAI Codex
- Task: test: cover client transport HTTP errors invalid responses and timeouts
- Review: TODO (student review pending)

## 2026-11-15: tweeter-web/test/network/ClientCommunicator.test.ts
- Tool: OpenAI Codex
- Task: fix: use the browser global type in client transport tests
- Review: TODO (student review pending)

## 2026-11-15: tweeter-web/test/integration/Milestone3.test.ts, tweeter-web/jest.integration.json, tweeter-web/package.json, tweeter-shared/src/model/net/Endpoints.ts, tweeter-shared/src/model/net/TweeterRequest.ts, tweeter-shared/src/model/net/TweeterResponse.ts
- Tool: OpenAI Codex
- Task: test: add live facade and story service integration tests against AWS
- Review: TODO (student review pending)

## 2026-11-15: tweeter-server/scripts/smoke-test.mjs, tweeter-web/test/integration/Milestone3.test.ts
- Tool: OpenAI Codex
- Task: test: exercise all deployed endpoints and CORS success and error paths
- Review: TODO (student review pending)

## 2026-11-15: docs/milestone-3/README.md
- Tool: OpenAI Codex
- Task: docs: explain milestone 3 layers data flow and passoff review exercises
- Review: TODO (student review pending)

## 2026-11-15: tweeter-web/.env
- Tool: OpenAI Codex
- Task: chore: configure the client to use the deployed milestone 3 API
- Review: TODO (student review pending)

## 2026-11-15: tweeter-server/scripts/generate-template.py, tweeter-server/template.yaml
- Tool: OpenAI Codex
- Task: fix: preserve cursor and nullable user schemas in API Gateway exports
- Review: TODO (student review pending)

## 2026-11-15: docs/milestone-3/render-sequence.py, docs/milestone-3/post-status-sequence.pdf
- Tool: OpenAI Codex
- Task: docs: diagram successful status posting across client and AWS objects
- Review: TODO (student review pending)

## 2026-11-15: docs/milestone-3/render-sequence.py, docs/milestone-3/post-status-sequence.pdf
- Tool: OpenAI Codex
- Task: fix: keep sequence diagram message labels within page margins
- Review: TODO (student review pending)

## 2026-11-15: docs/milestone-3/swagger.json
- Tool: OpenAI Codex
- Task: docs: export the deployed Swagger API with verified schemas and integrations
- Review: TODO (student review pending)

## 2026-11-15: tweeter-server/test/Handlers.test.ts
- Tool: OpenAI Codex
- Task: test: ensure unexpected server failures do not disclose internal details
- Review: TODO (student review pending)

## 2026-11-15: docs/milestone-3/RUNBOOK.md
- Tool: OpenAI Codex
- Task: docs: add reproducible run deploy test and submission instructions
- Review: TODO (student review pending)

## 2026-11-15: README.md, AI-ATTRIBUTION.md, docs/milestone-3/VERIFICATION.md
- Tool: OpenAI Codex
- Task: docs: record verification evidence and link milestone learning materials
- Review: TODO (student review pending)

## 2026-11-15: .gitattributes
- Tool: OpenAI Codex
- Task: build: preserve generated PDF artifacts as binary files in Git
- Review: TODO (student review pending)

## 2026-11-15: docs/milestone-3/VERIFICATION.md
- Tool: OpenAI Codex
- Task: feat: complete milestone 3 API implementation and submission materials
- Review: TODO (student review pending)
