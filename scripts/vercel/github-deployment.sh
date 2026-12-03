#!/usr/bin/env bash
set -euo pipefail

: "${GITHUB_REPOSITORY:?}"
: "${GH_TOKEN:?}"
api="repos/$GITHUB_REPOSITORY"

pr_state() {
  gh api "$api/pulls/$1" --jq '.state + " " + .head.sha'
}

deactivate() {
  local id="$1"
  local state
  state=$(gh api "$api/deployments/$id/statuses?per_page=1" --jq '.[0].state // ""')
  if [[ "$state" != inactive ]]; then
    gh api --method POST "$api/deployments/$id/statuses" \
      -f state=inactive -F auto_inactive=false >/dev/null
  fi
}

case "${1:-}" in
  publish)
    : "${PR:?}" "${EXPECTED_HEAD:?}" "${PREVIEW_URL:?}"
    [[ "$PR" =~ ^[1-9][0-9]*$ ]]
    [[ "$EXPECTED_HEAD" =~ ^[0-9a-f]{40}$ ]]
    [[ "$PREVIEW_URL" =~ ^https://[a-zA-Z0-9-]+\.vercel\.app$ ]]
    environment="preview-pr-$PR"
    state=$(pr_state "$PR")
    [[ "$state" == "open $EXPECTED_HEAD" ]] || exit 0
    # Associate the deployment with the actual PR head, not the synthetic merge ref.
    # The existing Verify job is the gate; do not request GitHub's auto-merge.
    deployment=$(jq -n --arg ref "$EXPECTED_HEAD" --arg env "$environment" \
      '{ref:$ref, environment:$env, auto_merge:false, required_contexts:[], production_environment:false, transient_environment:false}' |
      gh api --method POST "$api/deployments" --input -)
    id=$(jq -er '.id' <<< "$deployment")
    log_url="$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"
    gh api --method POST "$api/deployments/$id/statuses" \
      -f state=success -f environment_url="$PREVIEW_URL" \
      -f log_url="$log_url" -F auto_inactive=true >/dev/null
    gh api "$api/deployments/$id" | jq -e --arg sha "$EXPECTED_HEAD" --arg env "$environment" \
      '.sha == $sha and .environment == $env and .production_environment == false' >/dev/null
    gh api "$api/deployments/$id/statuses?per_page=1" | jq -e --arg url "$PREVIEW_URL" \
      '.[0].state == "success" and .[0].environment_url == $url' >/dev/null
    # A close may race with publication; reconciliation also retries periodically.
    state=$(pr_state "$PR")
    if [[ "$state" == closed\ * ]]; then deactivate "$id"; fi
    ;;
  reconcile)
    # Scan only our per-PR environments, including previous workflow runs.
    rows=$(gh api --paginate "$api/deployments?per_page=100" \
      --jq '.[] | select(.environment | test("^preview-pr-[1-9][0-9]*$")) | [.environment, .id] | @tsv')
    if [[ -n "$rows" ]]; then
      while IFS= read -r environment; do
        pr=${environment#preview-pr-}
        state=$(pr_state "$pr")
        if [[ "$state" == closed\ * ]]; then
          while IFS= read -r id; do
            deactivate "$id"
          done < <(awk -v env="$environment" '$1 == env { print $2 }' <<< "$rows")
        fi
      done < <(cut -f1 <<< "$rows" | sort -u)
    fi
    ;;
  *) echo 'Usage: github-deployment.sh publish|reconcile' >&2; exit 2 ;;
esac
