# Milestone 3 implementation plan

Approved in conversation on 2026-11-14. Use the configured AWS identity and us-west-2.

1. Preserve existing uncommitted test cleanup and the existing ZIP.
2. Introduce shared DTOs and typed request/response contracts.
3. Add server handlers delegating to services that use FakeData.
4. Add ClientCommunicator and ServerFacade; migrate the three client services.
5. Define and deploy 14 POST endpoints with SAM, validation, CORS, and documented errors.
6. Verify builds, existing tests, focused boundary tests, and live integration tests.
7. Export Swagger, render a status-post sequence PDF, prepare a source archive and learning guide.
8. Tag only the verified completion commit milestone-3.

The public MW and TTh schedules list November 17, 2026 for M3 and M3 Documents.
Canvas supplies the exact deadline. The course asks for 20 substantial commits over
3-5 days. Commits will use actual dates; a single session cannot meet that duration.
The spec names an oral interview as the consequence of insufficient substantial commits.

Baseline: all 16 existing tests pass; shared and web builds pass with existing CommonJS
interop and bundle-size warnings. Existing milestone markers are Git tags.
