#!/usr/bin/env bash
set -euo pipefail

# Recovery never deploys an arbitrary branch or unpublished main changes.
[[ "${GITHUB_EVENT_NAME:-}" == workflow_dispatch && "${GITHUB_REF:-}" == refs/heads/main ]] || {
  echo "::error::Run Redeploy Production from main." >&2
  exit 1
}
version=$(cat VERSION)
[[ "$version" =~ ^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]]
tag="v$version"
published=$(gh release view "$tag" --repo "$GITHUB_REPOSITORY" --json isDraft,isPrerelease,tagName)
jq -e --arg tag "$tag" '.tagName == $tag and (.isDraft | not) and (.isPrerelease | not)' <<< "$published" >/dev/null
sha=$(git rev-parse --verify "refs/tags/$tag^{commit}")
git merge-base --is-ancestor "$sha" HEAD
[[ "$(git show "$sha:VERSION")" == "$version" ]]
printf 'sha=%s\nversion=%s\n' "$sha" "$version" >> "$GITHUB_OUTPUT"
