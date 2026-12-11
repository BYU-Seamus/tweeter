# Tweeter API

The API and background workers are written in TypeScript and run on AWS Lambda.
DynamoDB stores accounts, sessions, relationships, stories, feeds, posting journals,
and delivery checkpoints. Profile images are stored in S3. API Gateway exposes the
user, follow, and status operations; SQS workers plan and deliver feed updates.

The deployed development runtime uses asynchronous post delivery. A successful
post response confirms that the story and delivery intent were saved. Feed updates
continue in the background. The queue workers use saved audience history, immutable
chunks, stable feed keys, and checkpoints to recover from retries. See the
[API reference](../docs/api/README.md) and [runtime notes](../docs/ASYNC-RUNTIME.md)
for request contracts and delivery details.

## Build and test

Run these commands from the repository root:

```sh
npm ci
npm run build --workspace tweeter-shared
npm run build --workspace tweeter-server
npm test --workspace tweeter-server
```

The Jest suites run locally and do not require AWS credentials. Build web and shared
code with `npm run build --workspace tweeter-web` and
`npm run build --workspace tweeter-shared` when changing their workspaces.

## Deployment

The SAM template is `tweeter-server/template.json`. The stack contains retained
stateful resources and queue workers. Before any deployment, read the
[rollout and recovery procedure](../docs/ASYNC-RUNTIME.md), check the current
[verification record](../docs/ASYNC-VERIFICATION.md), inspect the proposed change
set, and confirm the target account and region. A successful local build does not
verify a deployment.

For the browser client, copy `tweeter-web/.env.example` to
`tweeter-web/.env.local` and set `VITE_API_URL` to the chosen API Gateway base URL.
Never place AWS credentials in client configuration.
