# Build, run, deploy, and verify Milestone 3

Run commands from the repository root unless another directory is specified.
Use Node.js 22 and npm; Python 3 is used for packaging and template generation.

## Run locally

```bash
npm ci
npm run build
npm start --workspace=tweeter-web
```

`tweeter-web/.env` contains the deployed API's public URL. It is configuration,
not a credential. Override it in ignored `.env.local` for another deployment.
Restart Vite after changing env files. A production build embeds that URL at
build time, so rebuild after changing it.

Configured backend: `https://gavovfkick.execute-api.us-west-2.amazonaws.com/prod`

Enter any nonempty dummy alias/password. The M3 server returns Allen Anderson.
Registration requires the normal fields and an image, but returns the same dummy
user. Do not use real credentials for dummy login/registration.

## Offline and live tests

```bash
npm test
TWEETER_SERVER_URL=https://gavovfkick.execute-api.us-west-2.amazonaws.com/prod npm run test:integration --workspace=tweeter-web
node tweeter-server/scripts/smoke-test.mjs https://gavovfkick.execute-api.us-west-2.amazonaws.com/prod
```

The live Jest suite uses Node's built-in fetch (no mocks). It intentionally fails
if TWEETER_SERVER_URL is missing. The offline suite excludes live integration tests.
The smoke script checks all 14 routes with success, OPTIONS, and invalid requests.

To inspect an error response directly:

```bash
curl -i https://gavovfkick.execute-api.us-west-2.amazonaws.com/prod/user/login \
  -H 'Content-Type: application/json' -d '{"alias":"","password":"dummy"}'
```

Expect HTTP 400, a JSON failure body, and Access-Control-Allow-Origin: *.

## Deploy changed server code

AWS SAM CLI is required for the script; installation instructions:
https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html
The script also uses SAM's cfn-lint validation support.
Authenticate using your normal configured AWS profile/region, then run:

```bash
bash tweeter-server/scripts/deploy.sh --region us-west-2
```

The script builds shared code first, compiles/bundles the server, zips lambda.js,
regenerates the SAM template, validates it, and deploys with SAM-managed S3 artifacts.
Its default stack name matches the live `tweeter-milestone-3` stack. Read the change
set before accepting changes. Use that stack for updates rather than creating another
API inadvertently. Do not delete the stack to fix routine deployment failures.

SAM's generated deployment resource changes on API updates; replacing that deployment
snapshot is normal. It does not delete the API or the functions.

During this implementation SAM CLI was unavailable locally. The authenticated AWS
MCP connection uploaded the same bundle and packaged SAM template to a private S3
bucket, validated the template in AWS, then created/reviewed/executed CloudFormation
change sets. The stack is still an ordinary SAM/CloudFormation stack and can be
updated using the script after installing SAM CLI.

The initial artifact bucket is `tweeter-m3-artifacts-697589240884-us-west-2`.
It is private, encrypted, versioned, requires HTTPS, and is retained separately from
the application stack. It contains deployment artifacts, not user images or records.
The script's --resolve-s3 may use SAM's own managed artifact bucket on future updates.

## Publish documentation and export Swagger

These example AWS CLI commands are for your own later deployments. Pick a new version
on each publication. The current published documentation version is 1.0.1.

```bash
aws apigateway create-documentation-version --region us-west-2 \
  --rest-api-id gavovfkick --documentation-version 1.0.2 --stage-name prod
aws apigateway get-export --region us-west-2 --rest-api-id gavovfkick \
  --stage-name prod --export-type swagger --parameters extensions=integrations \
  --accepts application/json docs/milestone-3/swagger.json
```

The checked-in swagger.json was exported from the actual stage with API Gateway
extensions. Verify all POST methods have descriptions and 200/400/500 responses.
Also verify PagedUserRequest and PagedStatusRequest contain lastItem, and UserResponse
contains user. An earlier allOf schema caused Gateway to drop those properties;
the generator uses direct references to preserve them. Swagger 2.0 cannot express
nullable unions fully; the descriptions explain null cursors and unknown users.

## Rebuild the diagram and source archive

Install reportlab into an isolated Python environment, then run:

```bash
python3 docs/milestone-3/render-sequence.py
```

The script writes output/pdf/post-status-sequence.pdf and copies the submission PDF
to docs/milestone-3/post-status-sequence.pdf. Render with pdftoppm and inspect the
whole page after editing labels.

After committing the final changes:

```bash
mkdir -p output/milestone-3
git archive --format=zip --prefix=tweeter/ --output=output/milestone-3/tweeter-milestone-3.zip milestone-3
```

This includes versioned source, docs, and lockfile, while excluding node_modules,
build output, secrets, and the existing untracked ZIP. Your pre-existing uncommitted
test cleanup remains outside the commit/tag/archive. The new archive is separate
from the ZIP that was present when work began.

## Debug by layer

1. Client console: missing VITE_SERVER_URL means local configuration is missing.
2. Browser Network tab: inspect POST URL/body/status and OPTIONS response.
3. Gateway test invocation: verify the method's direct integration and error mapping.
4. Lambda test invocation: supply the request object itself, not a proxy event.
5. CloudWatch: find /aws/lambda/<physical-function-name>. Bodies and credentials are
   deliberately not logged. Look for error names and AWS invocation failures.
6. HTTP 403 often means a wrong URL, path, or stage. HTTP 400 indicates bad input.
   HTTP 500 indicates a server/integration issue; check Lambda and Gateway first.
7. UI works until scrolling: check lastItem serialization, nested users in status
   DTOs, and hasMore. Do not replace a cursor with a page number.

No browser was connected to the agent session, so manual browser passoff remains
your review step. Test login/register/logout, navigation to other users, followers,
followees, feed/story scrolling, follow/unfollow, and posting before submission.

## Submission checklist

- Review the learning guide and implementation commits.
- Fill in your own review notes in AI-ATTRIBUTION.md.
- Confirm the exact deadline/time in Canvas; both public Fall 2026 schedules list
  November 17 for M3 and its documents.
- Submit the new source ZIP, exported Swagger, sequence PDF, and attribution log.
- Arrange the required passoff; do not treat this implementation as a submission.
- The recorded commits do not claim multi-day development or student review.
