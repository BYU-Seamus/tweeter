# Milestone 3: learn and review the implementation

This guide explains the changes; it does not certify that you have reviewed them.
Read a section, open its files, and work through its exercise before submitting.
Use `AI-ATTRIBUTION.md` to record your own review honestly.

## What changed

Milestone 2 put dummy backend behavior in the browser's three services. Milestone 3
moves that behavior into three server services running in AWS. The React components
and presenters keep the same responsibilities and service method signatures.

Follow one call through these files, in this order:

1. `tweeter-web/src/presenter/Paged/UserItem/FolloweePresenter.ts`: asks for the next page.
2. `tweeter-web/src/model.service/FollowService.ts`: converts domain arguments to a request.
3. `tweeter-web/src/network/ServerFacade.ts`: selects the endpoint and converts returned DTOs.
4. `tweeter-web/src/network/ClientCommunicator.ts`: POSTs JSON, checks HTTP/envelope errors.
5. `tweeter-server/template.yaml`: maps the URL and POST method to one specific Lambda.
6. `tweeter-server/src/handler/FollowHandlers.ts`: validates input, calls the server service,
   and constructs the response DTOs.
7. `tweeter-server/src/service/FollowService.ts`: asks FakeData for the page.

The result unwinds through the awaited promises to the presenter, which updates the
observer. The browser renders the new items. The network promise represents a future
result; it does not block the browser thread while AWS is working.

**Exercise:** set breakpoints in the client service, facade, and communicator. Load
followees. Predict the JSON body before looking at the Network tab. Explain which
parts of this call execute locally and which execute in AWS.

## Why both services and a facade?

The existing client Service API is what the presenters already use. It handles
client-oriented conversion, such as registration image bytes to base64. ServerFacade
presents typed operations over the remote API and converts response DTOs into domain
objects. ClientCommunicator handles the common HTTP mechanics. This is the facade
pattern from the course: callers see methods rather than URL and fetch details.

The Lambda handlers are an input/output boundary, not the business layer. Server
services contain the dummy behavior today and will orchestrate persistence in later
milestones. All server services import FakeData; the client source imports none.
The class remains exported from the shared module so the server can reuse it.

**Exercise:** explain why a presenter should not import fetch, and why a handler
should delegate rather than contain the page-selection algorithm.

## JSON is data, not a class instance

`User` contains private backing fields and getters. Sending `JSON.stringify(user)`
directly exposes backing-field names, and `JSON.parse` does not recreate methods or
getters. A TypeScript assertion such as `json as User` changes no runtime behavior.

Each domain type now has a `dto` getter and a static `fromDto` factory. UserDto is
`{ firstName, lastName, alias, imageUrl }`; AuthTokenDto is `{ token, timestamp }`;
StatusDto is `{ post, user: UserDto, timestamp }`. Reconstructing a Status also
reconstructs its User and recomputes post segments through the existing constructor.

Existing `toJson`/`fromJson` methods retain their original storage format so remembered
browser sessions keep working. Wire DTOs and browser storage have separate purposes.

**Exercise:** compare `JSON.parse(JSON.stringify(user.dto)).name` with
`User.fromDto(user.dto).name`. Why is the first undefined? Trace a status containing
`@amy` and a URL through serialization and explain why its links still render.

## Requests and responses

All operations use POST, as recommended in the assignment. They use shared interfaces
in `tweeter-shared/src/model/net`. Authenticated operations include an auth token DTO
in their body. Login and register return a user DTO and token DTO.

For example, a first followers request is:

```json
{
  "authToken": { "token": "dummy-session", "timestamp": 1 },
  "userAlias": "@allen",
  "pageSize": 3,
  "lastItem": null
}
```

The response includes `success`, `items`, and `hasMore`. A second page sends the last
UserDto from the first page as `lastItem`. Page numbers are unnecessary. Status
pagination sends the last StatusDto, including its nested UserDto. Counts and
following flags come from the server and are random dummy values, so tests check
valid ranges/types instead of assuming a specific random number.

**Exercise:** for followers of @allen with pageSize 3, predict both first pages:
@amy, @bob, @bonnie; then @chris, @cindy, @dan. Explain how the server advances the
cursor and why @allen is omitted. Find the test that checks the final empty page.

## Errors and CORS

`Validation.ts` checks that requests are objects, required strings are nonempty,
tokens/statuses have numeric timestamps, and page sizes are integers from 1 to 100.
This validates shape; M3 does not implement genuine authentication or token expiry.

The handler wrapper awaits the service call. Bad input becomes a Lambda error tagged
`[bad-request]`; unexpected failures become `[internal-server-error]`. API Gateway's
direct Lambda integration maps those errors to HTTP 400 or 500 and a consistent
`{ success: false, message: ... }` body. The internal exception is not sent to clients.
Requests, passwords, image bytes, and tokens are not logged.

ClientCommunicator checks HTTP status and the response success flag. It also rejects
invalid envelopes and times out after 15 seconds using AbortController. Errors reach
the existing presenter error-reporting mechanism; the network layer does not show toasts.

CORS is a browser permission check. JSON POSTs from localhost to AWS require an OPTIONS
preflight. Both successful POST responses and error responses include
Access-Control-Allow-Origin. Gateway-generated 4xx/5xx responses also get CORS headers.
Without those headers, a useful server error can appear as a generic browser failure.

**Exercise:** submit an empty alias directly to the login endpoint. Verify HTTP 400
and its CORS header. Explain the difference between a Lambda error, an HTTP error,
and an error thrown by ClientCommunicator. Explain why a curl success alone does not
prove that a browser can call the API.

## How the AWS resources fit together

The SAM template defines one REST API, fourteen functions, an execution role, and a
retained seven-day log group for each function. SAM expands it to CloudFormation.
Each function uses one export of the bundled `lambda.js` file, such as `lambda.story`.
Sharing a bundle does not turn these into one Lambda: each feature is a separate AWS
function and has its own handler setting and log group.

The execution role can write only logs for this stack. Dummy services need no S3,
DynamoDB, or SQS permissions. API Gateway has separate resource-based permission to
invoke each function. Execution permissions and invocation permissions solve different
problems. No database or queue is created in M3.

`generate-template.py` maintains repeated Swagger/integration configuration in one
place and generates `template.yaml` (JSON is also valid YAML). Edit the generator,
then regenerate the template. Endpoint constants are in shared Endpoints.ts; update
the generator and tests together if an endpoint changes.

The template uses direct Lambda integration, matching the course SAM example. The
handler receives a request object directly, rather than a proxy event containing a
body string. Do not change the integration to aws_proxy without changing handlers.

The server build bundles its shared-code dependencies with esbuild. This avoids broken
workspace symlinks in AWS and does not require a Lambda layer. Node.js 22 is used
because it is a currently supported runtime; older course templates use older versions.

**Exercise:** find the handler name, integration URI, and invocation permission for
story in the deployed stack. Explain why successful local compilation cannot establish
that the role, Gateway mappings, or deployed stage are correct.

## Testing and review

- Existing component/presenter tests protect the original UI behavior.
- Server tests check invalid input, concrete dummy data, DTO reconstruction, cursors,
  and final-page behavior.
- Transport tests check POST formatting, error envelopes, HTTP failures, and timeout.
- Live Jest tests use real fetch through the deployed API: registration, followers,
  counts, and StatusService story retrieval. They are separate from offline tests.
- The smoke script exercises all 14 POST routes, OPTIONS, and invalid-input responses.

A passing test does not substitute for reviewing the requirements and source. The
integration tests intentionally depend on M3 dummy values; update them when M4 adds
real data. They must not be rewritten to mock fetch and still called integration tests.

**Before passoff, explain without notes:** facade versus service; DTO versus class;
client versus server execution; async calls and observer callbacks; cursor pagination;
API Gateway versus Lambda; execution role versus invocation permission; HTTP 400
versus 500; why CORS matters; and which behavior remains dummy in M3.

## Milestone boundaries

Login and register always return Allen Anderson for nonempty input. Image bytes are
sent as base64 but not uploaded to permanent storage. Counts/relationships are random.
Logout does not persistently revoke sessions. Post/follow/unfollow acknowledge valid
requests but do not persist changes. Feed and story return the existing shared dummy
status list. These preserve M2 behavior and follow the M3 specification; M4 adds real
user/session/data management. This deployment is a coursework backend.

Your review is still pending. Read each commit with `git show`, perform the exercises,
and replace the attribution log's Review TODOs with your own specific observations.
The commits use real timestamps. A one-session implementation does not establish the
course's requested 3-5 days of work, regardless of its commit count.
