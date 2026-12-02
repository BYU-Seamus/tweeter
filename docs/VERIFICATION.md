# Historical API verification and submission artifacts

The November 30 persistent deployment supersedes the dummy API described below.
Current results, commands, artifacts and pending owner browser checks are in
[PERSISTENCE-VERIFICATION.md](PERSISTENCE-VERIFICATION.md). This historical record
preserves the owner's November 17 notes verbatim.

Verification date: **November 16, 2026 (America/Denver)**. The project owner
explicitly authorized starting this work ahead of the original November 17
schedule and plans additional verification on November 17. That future work is
pending; no third work day or human verification is claimed by this record.

## Automated verification completed

| Check | Result |
| --- | --- |
| Shared, server and web production builds | Pass |
| Server Jest suites | 110 tests pass in 7 suites |
| Web unit/component/presenter suites | 67 tests pass in 8 suites |
| Deployed Jest integration suites, no mocks | 29 tests pass in 2 suites |
| Fourteen client service operations | All use the API; no client source uses FakeData |
| API method documentation | Version `2026-11-16-final-api` published to stage `dev` |
| Deployed Swagger export | 14 described POST methods, AWS proxy extensions, 200/400/500 definitions |
| UML PDF | One vector page, rendered and visually checked |
| Source archive | Generated from versioned source; CRC and SHA-256 manifest checked |
| Browser UI smoke testing | Pending: computer-use inventory has no browsers |

The deployed suites include required ServerFacade registration, followers and
both count features, plus successful story retrieval through client StatusService.
They also cover every other feature, full 21-user and 44-status cursor chains,
domain reconstruction, nonpersistent posting, and success/error CORS and OPTIONS
on all fourteen routes. They use native fetch in a Node Jest environment and are
separate from the default local suites. Existing local handler tests cover generic
500 responses without intentionally breaking the deployed service.

The live API remains the dummy-data development deployment: counts/status are
random, both status lists are unfiltered, and posts, follows and sessions are not
persisted. Existing CommonJS compatibility/large-chunk build warnings remain.
Previously recorded Guard results remain 13 pass, 15 skip and four fail for
reserved concurrency, DLQs, VPC attachment and stage access logging. No Guard
compliance pass or durable CloudTrail audit retention is claimed.

## Repeat the checks on November 17

From the repository root, after installing dependencies with `npm ci` if needed:

```sh
npm run build --workspace tweeter-shared
npm run build --workspace tweeter-server
npm test --workspace tweeter-server
npm run build --workspace tweeter-web
npm test --workspace tweeter-web -- --runInBand
TWEETER_API_URL=https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev npm run test:integration --workspace tweeter-web
```

The deployed command requires network access, a running dummy API and a Node
runtime with native fetch. It needs no AWS credentials. Its assertions deliberately
check the current dummy dataset; update them when persistence replaces FakeData.
Do not change assertions merely to make an unexpected deployment pass.

For the browser, configure `tweeter-web/.env.local` using `.env.example` and set
`VITE_API_URL` to the base URL above, then run `npm run start --workspace tweeter-web`.
Restart Vite after changing its environment. Check the following and record real
results, browser/version, date and any fixes in the verification notes below:

- [X] Register with dummy inputs; verify the returned Allen Anderson profile.
- [X] Log in; verify user details and selected-profile lookup.
- [X] Switch Amy/Bob profiles rapidly; older responses must not overwrite the
  selected profile's counts/status. Navigate during follow/unfollow too.
- [X] Scroll followers and followees through the final page; selected aliases are
  omitted and there are no skipped/duplicated users.
- [X] Follow and unfollow; check loading/message cleanup and valid selected-user
  counts. Random subsequent status/counts are expected in the dummy API.
- [X] Scroll feed and story pages; check links, mentions, dates, pagination and
  empty end pages. Both lists currently contain the same unfiltered dummy data.
- [X] Submit a status; check the progress message, cleared input, success message
  and loading cleanup. It will not appear in later dummy pages.
- [X] Log out; verify UI cleanup and navigation.
- [X] Rerun the commands above and record outcomes with the actual November 17 date.

### Owner's November 17 verification notes

Everything is working correctly. No issues found, except that when I accidentally picked a very large file as my registration image file it hung. That may have been because I'm in and out of servicable areas right now.

## Deliverables and regeneration

- API export: `docs/api/tweeter-swagger.json`; endpoint reference and export
  instructions are in `docs/api/README.md`.
- Editable sequence: `docs/diagrams/post-status-sequence.puml`; rendering instructions
  are in `docs/diagrams/README.md`.
- PDF: `output/pdf/post-status-sequence.pdf` (supplied separately from source ZIP).
- Source ZIP: `output/submission/tweeter-source.zip`; regenerate with
  `python3 scripts/package-source.py` after committing or staging all new source.
  It includes current versioned source, required assets, tests, API export,
  editable diagram, rendering/packaging scripts and AI-ATTRIBUTION.md. It excludes
  dependencies, compiled bundles/dist, local environment files, AWS settings,
  output artifacts and Git metadata. A SHA-256 manifest is inside the archive
  and alongside it. Regenerate after tomorrow's changes; do not use a stale ZIP.

The ZIP and manifest are rebuildable local outputs, excluded from Git to avoid
self-reference. This record does not submit anything to Canvas. The previous
`feature/backend-integration` workflow described by this record is
complete. Follow DEVELOPMENT-HANDOFF.md for the current persistence review gate
and eventual integration-to-main PR. Do not merge without owner authorization.
