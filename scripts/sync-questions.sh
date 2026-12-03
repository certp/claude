#!/usr/bin/env bash
set -euo pipefail

fail() {
  printf '::error::%s\n' "$1" >&2
  exit 1
}

summary() {
  printf '%s\n' "$1" >> "$GITHUB_STEP_SUMMARY"
}

output() {
  printf '%s=%s\n' "$1" "$2" >> "$GITHUB_OUTPUT"
}

open_prs() {
  gh api --method GET --paginate --slurp "repos/$GITHUB_REPOSITORY/pulls" \
    -f state=open -f "base=$BASE_BRANCH" -F per_page=100 | jq -c 'add // []'
}

check_base() {
  local expected=$1 actual
  actual=$(gh api "repos/$GITHUB_REPOSITORY/branches/$BASE_BRANCH" --jq '.commit.sha')
  [[ "$actual" == "$expected" ]] || fail 'Default branch changed; dispatch a fresh run.'
}

check_approval_rule() {
  if ! gh api "repos/$GITHUB_REPOSITORY/environments/$APPROVAL_ENV" |
    jq -e 'any(.protection_rules[]?; .type == "required_reviewers" and (.reviewers | length > 0))' >/dev/null; then
    fail 'Configure Required reviewers on the question-sync-approval environment before updating an existing PR.'
  fi
}

verify_approval() {
  # Start a fresh dispatch rather than reusing an approval from an earlier attempt.
  [[ "$GITHUB_RUN_ATTEMPT" == 1 ]] || fail 'Dispatch a fresh run for a new approval.'
  check_approval_rule
  gh api "repos/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID/approvals" |
    jq -e --arg environment "$APPROVAL_ENV" \
      'any(.[]; .state == "approved" and any(.environments[]?; .name == $environment))' >/dev/null ||
    fail 'No recorded approval for this workflow environment.'
}

resolve_release() {
  tag=$(GH_TOKEN="$QUESTION_BANK_TOKEN" gh api repos/certp/questions/releases/latest --jq '.tag_name')
  git check-ref-format "refs/tags/$tag"
  local encoded_tag object type depth
  encoded_tag=$(jq -rn --arg tag "$tag" '$tag | @uri')
  object=$(GH_TOKEN="$QUESTION_BANK_TOKEN" gh api "repos/certp/questions/git/ref/tags/$encoded_tag" --jq '.object')
  for ((depth = 0; depth < 16; depth++)); do
    type=$(jq -r '.type' <<< "$object")
    revision=$(jq -r '.sha' <<< "$object")
    [[ "$revision" =~ ^[0-9a-f]{40}$ ]] || fail 'Invalid release object SHA.'
    if [[ "$type" == commit ]]; then
      return
    fi
    [[ "$type" == tag ]] || fail 'Release tag must reference a commit.'
    object=$(GH_TOKEN="$QUESTION_BANK_TOKEN" gh api "repos/certp/questions/git/tags/$revision" --jq '.object')
  done
  fail 'Unable to resolve annotated release tag.'
}

validate_pr() {
  local pr=$1 base=$2
  jq -e --arg repo "$GITHUB_REPOSITORY" --arg branch "$BASE_BRANCH" --arg base "$base" \
    '.state == "open" and .head.repo.full_name == $repo and .head.ref != $branch and
      .base.repo.full_name == $repo and .base.ref == $branch and .base.sha == $base' \
    <<< "$pr" >/dev/null || fail 'Only same-repository PRs targeting the current default branch are supported.'
}

fetch_head() {
  local ref=$1 sha=$2
  git check-ref-format "refs/heads/$ref"
  [[ "$sha" =~ ^[0-9a-f]{40}$ ]] || fail 'Invalid target SHA.'
  gh auth setup-git
  git fetch --no-tags origin "refs/heads/$ref"
  [[ "$(git rev-parse FETCH_HEAD)" == "$sha" ]] || fail 'PR head changed; dispatch again.'
}

question_revision() {
  local mode type sha path
  read -r mode type sha path <<< "$(git ls-tree "$1" -- questions)"
  [[ "$mode" == 160000 && "$type" == commit && "$path" == questions ]] || fail 'Expected a question gitlink.'
  printf '%s\n' "$sha"
}

next_version() {
  local previous=$1 base=$2 major minor patch
  local pattern='^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$'
  [[ "$previous" =~ $pattern && "$base" =~ $pattern ]] || fail 'Invalid stable VERSION.'
  if [[ "$previous" != "$base" && "$(printf '%s\n' "$previous" "$base" | sort -V | tail -1)" == "$previous" ]]; then
    printf '%s\n' "$previous"
  else
    IFS=. read -r major minor patch <<< "$base"
    printf '%s.%s.%s\n' "$major" "$minor" "$((patch + 1))"
  fi
}

plan() {
  local mode=$1 base target ref number url previous_revision previous next pr prs
  base=$(git rev-parse HEAD)
  check_base "$base"
  resolve_release
  target=$base
  ref=$SYNC_BRANCH
  number=''
  url=''
  if [[ "$mode" == update ]]; then
    number=$(jq -r '.number' "$GITHUB_EVENT_PATH")
    [[ "$number" =~ ^[1-9][0-9]*$ ]] || fail 'Expected a pull request event.'
    pr=$(gh api "repos/$GITHUB_REPOSITORY/pulls/$number")
    validate_pr "$pr" "$base"
    target=$(jq -r '.head.sha' <<< "$pr")
    [[ "$target" == "$(jq -r '.pull_request.head.sha' "$GITHUB_EVENT_PATH")" ]] ||
      fail 'PR head changed; use its latest pipeline.'
    ref=$(jq -r '.head.ref' <<< "$pr")
    url=$(jq -r '.html_url' <<< "$pr")
    fetch_head "$ref" "$target"
  else
    prs=$(open_prs)
    pr=$(jq -c --arg repo "$GITHUB_REPOSITORY" --arg ref "$SYNC_BRANCH" \
      '[.[] | select(.head.repo.full_name == $repo and .head.ref == $ref)] | first // empty' <<< "$prs")
    if [[ -n "$pr" ]]; then
      summary "Standalone sync PR already exists: $(jq -r '.html_url' <<< "$pr"). Use its PR pipeline to approve an update."
      output mode noop
      return
    fi
  fi

  previous_revision=$(question_revision "$target")
  if [[ "$previous_revision" == "$revision" ]]; then
    summary "Already pinned to question release $tag; no changes."
    output mode noop
    return
  fi
  previous=$(git show "$target:VERSION")
  next=$(next_version "$previous" "$(git show "$base:VERSION")")

  summary "Question release: $tag ($revision)"
  summary "Current revision: $previous_revision"
  summary "App VERSION: $previous → $next"
  if [[ "$mode" == update ]]; then
    summary "Approval required: PR #$number — $url"
    summary "Exact PR head: $target"
    check_approval_rule
  else
    summary 'Create a standalone question sync PR.'
  fi

  output mode "$mode"
  output pr_number "$number"
  output pr_url "$url"
  output plan "$(jq -cn --arg mode "$mode" --arg base "$base" --arg target "$target" \
    --arg ref "$ref" --arg number "$number" --arg tag "$tag" --arg revision "$revision" \
    --arg previous_revision "$previous_revision" --arg previous "$previous" --arg next "$next" \
    '{mode:$mode,base:$base,target:$target,ref:$ref,number:$number,tag:$tag,revision:$revision,
      previous_revision:$previous_revision,previous:$previous,next:$next}')"
}

apply() {
  local mode=$1 base target ref number tag revision previous_revision previous next prs pr
  local version_blob commit remote_ref remote_sha url body
  [[ "$(jq -r '.mode' <<< "$PLAN")" == "$mode" ]] || fail 'Invalid sync plan.'
  base=$(jq -r '.base' <<< "$PLAN")
  target=$(jq -r '.target' <<< "$PLAN")
  ref=$(jq -r '.ref' <<< "$PLAN")
  number=$(jq -r '.number' <<< "$PLAN")
  tag=$(jq -r '.tag' <<< "$PLAN")
  revision=$(jq -r '.revision' <<< "$PLAN")
  previous_revision=$(jq -r '.previous_revision' <<< "$PLAN")
  previous=$(jq -r '.previous' <<< "$PLAN")
  next=$(jq -r '.next' <<< "$PLAN")
  [[ "$(git rev-parse HEAD)" == "$base" ]] || fail 'Checkout differs from planned base.'
  check_base "$base"
  git check-ref-format "refs/tags/$tag"
  git check-ref-format "refs/heads/$ref"
  [[ "$revision" =~ ^[0-9a-f]{40}$ && "$ref" != "$BASE_BRANCH" ]] || fail 'Invalid planned target.'
  if [[ "$mode" == update ]]; then
    [[ "$number" == "$(jq -r '.number' "$GITHUB_EVENT_PATH")" &&
       "$target" == "$(jq -r '.pull_request.head.sha' "$GITHUB_EVENT_PATH")" ]] ||
      fail 'Plan does not match the triggering PR.'
    pr=$(gh api "repos/$GITHUB_REPOSITORY/pulls/$number")
    validate_pr "$pr" "$base"
    jq -e --arg number "$number" --arg ref "$ref" --arg sha "$target" \
      '(.number | tostring) == $number and .head.ref == $ref and .head.sha == $sha' \
      <<< "$pr" >/dev/null || fail 'Approved PR or head changed; use its latest pipeline.'
    fetch_head "$ref" "$target"
    remote_sha=$target
  else
    [[ "$target" == "$base" && "$ref" == "$SYNC_BRANCH" ]] || fail 'Invalid standalone plan.'
    prs=$(open_prs)
    jq -e --arg repo "$GITHUB_REPOSITORY" --arg ref "$SYNC_BRANCH" \
      'all(.[]; .head.repo.full_name != $repo or .head.ref != $ref)' <<< "$prs" >/dev/null ||
      fail 'A standalone sync PR already exists; use its PR pipeline.'
    gh auth setup-git
    remote_sha=$(git ls-remote --heads origin "refs/heads/$ref" | cut -f1)
  fi
  [[ "$(question_revision "$target")" == "$previous_revision" &&
    "$(git show "$target:VERSION")" == "$previous" &&
    "$(next_version "$previous" "$(git show "$base:VERSION")")" == "$next" &&
    "$revision" != "$previous_revision" ]] || fail 'Planned changes no longer match.'

  # Read only the trusted Git tree. Never checkout or execute PR files or question data.
  git read-tree "$target"
  git update-index --cacheinfo "160000,$revision,questions"
  if [[ "$next" != "$previous" ]]; then
    version_blob=$(printf '%s\n' "$next" | git hash-object -w --stdin)
    git update-index --cacheinfo "100644,$version_blob,VERSION"
  fi
  git config user.name 'github-actions[bot]'
  git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
  commit=$(git commit-tree "$(git write-tree)" -p "$target" -m "chore: sync question bank $tag")
  remote_ref="refs/heads/$ref"
  check_base "$base"
  # Existing PR commits always have the approved head as their parent.
  git push --force-with-lease="$remote_ref:$remote_sha" origin "$commit:$remote_ref"

  if [[ "$mode" == update ]]; then
    summary "Updated PR #$number to question release $tag (VERSION $next)."
    return
  fi
  body=$(printf '## Summary\n\nUpdate question bank to release %s.\n\n## Version bump\n\n- Previous version: %s\n- New version: %s\n- Bump type: patch\n- Reason: refresh the published question bank.\n\n## Verification\n\n- [x] VERSION increased.\n- [ ] Existing PR CI and E2E pass.\n- [x] UI design not applicable.\n' "$tag" "$previous" "$next")
  url=$(gh pr create --repo "$GITHUB_REPOSITORY" --base "$BASE_BRANCH" \
    --head "$ref" --title "chore: sync question bank $tag" --body "$body")
  summary "Created $url"
}

if [[ "$BASH_SOURCE" == "$0" ]]; then
  case "$1" in
    plan) plan "$2" ;;
    verify-approval) verify_approval ;;
    apply) apply "$2" ;;
    *) fail 'Unknown question sync command.' ;;
  esac
fi
