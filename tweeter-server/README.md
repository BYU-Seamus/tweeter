# Tweeter API

Build shared code, then server bundles from the repository root:

```sh
npm install
npm run build --workspace tweeter-shared
npm run build --workspace tweeter-server
cd tweeter-server
sam validate --lint --template-file template.json
sam build --template-file template.json
sam deploy --template-file .aws-sam/build/template.yaml --config-file "$PWD/samconfig.toml"
```

SAM uses the default AWS profile in us-east-1 and creates the isolated `tweeter-users-dev` stack. Review the change set before deployment. Lambda bundles include shared runtime dependencies without a separately maintained layer. These public development endpoints use dummy authentication and do not persist users or sessions.

Copy `tweeter-web/.env.example` to `tweeter-web/.env.local` and set VITE_API_URL to the stack's ApiUrl output. Restart Vite after changing it. Never put AWS credentials in frontend configuration.

Only user endpoints are being introduced now. Follow and status services retain their existing local behavior until their separate implementation.

## Server tests

From the repository root, build the shared package and run the TypeScript Jest suites:

```sh
npm run build --workspace tweeter-shared
npm test --workspace tweeter-server
```

Jest uses ts-jest with tsconfig.test.json and a Node environment. The handler suite uses @typestrong/ts-mockito to stub UserService and verify delegation, DTO conversion, validation, and error responses. Separate suites check the real dummy service and domain serialization. These tests run locally without AWS credentials or a deployed API.

The production build still compiles only src; it does not emit or bundle test files. Run `npm run build --workspace tweeter-server` separately to verify production compilation and Lambda bundling.
