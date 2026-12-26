#!/usr/bin/env bash
# Builds and deploys Pocketlog to AWS, then applies the database schema.
set -euo pipefail
cd "$(dirname "$0")/.."

./scripts/package.sh
terraform -chdir=infra init -input=false
terraform -chdir=infra apply "$@" # asks for approval unless given -auto-approve

result=$(mktemp)
aws lambda invoke --region ap-southeast-2 --function-name pocketlog-migrate \
  --query FunctionError --output text --no-cli-pager "$result" | grep -qx None \
  || { echo "Migration failed:"; cat "$result"; exit 1; }
echo "Schema applied: $(cat "$result")"
terraform -chdir=infra output -raw url
