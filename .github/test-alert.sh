#!/usr/bin/env bash
# Simulate the CLI. Never send an actual notification from this test.
set -euo pipefail
export GITHUB_REPOSITORY=example/rates GITHUB_REPOSITORY_OWNER=example GITHUB_SERVER_URL=https://example.invalid GITHUB_RUN_ID=123
gh(){
  if [[ "$1" == api ]]; then printf '%s' "$issues"
  else echo "$@"; fi
}
export -f gh
export issues='[]'
[[ "$(bash .github/rates-alert.sh success)" == "" ]]
[[ "$(bash .github/rates-alert.sh failure)" == 'issue create '*"--assignee example" ]]
export issues='[{"title":"Daily EUR rates — refresh failed","number":9}]'
[[ "$(bash .github/rates-alert.sh failure)" == 'issue comment 9 '* ]]
[[ "$(bash .github/rates-alert.sh success)" == 'issue close 9 '* ]]
echo "Alert creation, deduplication and recovery passed"
