#!/usr/bin/env bash
# AI-assisted: see AI-ATTRIBUTION.md
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build --workspace=tweeter-shared
npm run package
python3 scripts/generate-template.py
# SAM uploads the local zip and deploys the template; retain the configured identity/region.
sam validate --lint --template-file template.yaml
sam deploy --template-file template.yaml --stack-name tweeter-milestone-3 \
  --resolve-s3 --capabilities CAPABILITY_IAM --no-fail-on-empty-changeset "$@"
