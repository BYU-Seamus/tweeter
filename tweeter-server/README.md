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
