# AI-assisted: see AI-ATTRIBUTION.md
TWEETER_API_URL ?= https://sehyctqwy3.execute-api.us-east-1.amazonaws.com/dev
export TWEETER_API_URL

.PHONY: m4b-tests
m4b-tests:
	npm run build --workspace tweeter-shared
	npm run test:integration --workspace tweeter-web -- --runTestsByPath integration/PostStatusPresenter.test.ts
