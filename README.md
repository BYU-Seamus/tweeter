# Tweeter

Tweeter is a full-stack social application built with React and TypeScript. It has a
TypeScript API on AWS Lambda, with DynamoDB for accounts, sessions, relationships,
stories, feeds, and posting state; S3 stores profile images; SQS handles background
feed delivery.

Users can register, sign in, follow accounts, browse paginated follower/followee
lists and timelines, and publish posts. Posting records the story and delivery intent
first. Queue workers then plan and deliver feed updates with stable IDs and saved
checkpoints, so retries can resume without duplicating feeds.

## Run the web app

The web client runs locally and uses the development API. Install the workspace
dependencies and build the shared package:

```sh
npm ci
npm run build --workspace tweeter-shared
```

Copy `tweeter-web/.env.example` to `tweeter-web/.env.local`. Set `VITE_API_URL` to
the API Gateway base URL you want to use, then start the client:

```sh
npm run start --workspace tweeter-web
```

The default development API URL is also set in the root `Makefile`; `make start`
builds all three workspaces and starts Vite with that URL. The client needs no AWS
credentials. Do not put AWS keys in frontend environment files.

## Build and check

```sh
npm run build --workspace tweeter-shared
npm run build --workspace tweeter-server
npm run build --workspace tweeter-web
npm test --workspace tweeter-server
npm test --workspace tweeter-web -- --runInBand
```

The server tests use local fakes and mocks; they do not need AWS credentials. The
web integration tests have separate setup and may call a deployed API. See
[verification notes](docs/ASYNC-VERIFICATION.md) for the latest recorded runtime
checks and their limits.

## Project docs

- [Architecture and runtime](docs/ASYNC-RUNTIME.md)
- [Rollout and live verification](docs/ASYNC-VERIFICATION.md)
- [Local and deployed verification commands](docs/LOAD-FIXTURE.md)
- [API reference](docs/api/README.md)
- [AWS storage and data model](docs/PERSISTENCE-STORAGE.md)
- [Account and session behavior](docs/ACCOUNTS-AND-SESSIONS.md)
- [Follow behavior](docs/PERSISTENT-FOLLOWS.md)
- [Stories, feeds, and posting](docs/PERSISTENT-TIMELINES.md)
- [Development handoff and review status](DEVELOPMENT-HANDOFF.md)
