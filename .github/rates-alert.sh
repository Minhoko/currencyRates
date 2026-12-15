#!/usr/bin/env bash
set -euo pipefail
title='Daily EUR rates — refresh failed'
repo="$GITHUB_REPOSITORY"
run="$GITHUB_SERVER_URL/$repo/actions/runs/$GITHUB_RUN_ID"
issue=$(gh api "repos/$repo/issues?state=open&creator=github-actions%5Bbot%5D&per_page=100" \
  | jq -r --arg title "$title" '[.[] | select(.title == $title and .pull_request == null)] | first | .number // empty')
if [[ "$1" == failure ]]; then
  body="Daily rate validation or publication failed. Check the [workflow run]($run) and the provider date on GitHub Pages before retrying."
  if [[ -z "$issue" ]]; then
    gh issue create --repo "$repo" --title "$title" --body "$body" --assignee "$GITHUB_REPOSITORY_OWNER"
  else
    gh issue comment "$issue" --repo "$repo" --body "$body"
  fi
elif [[ "$1" == success && -n "$issue" ]]; then
  gh issue close "$issue" --repo "$repo" --comment "Both public rate files verified in [this run]($run)."
fi
