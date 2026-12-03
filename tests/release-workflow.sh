#!/usr/bin/env bash
set -euo pipefail

root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT
repo_root=$(git rev-parse --show-toplevel)
export GITHUB_REPOSITORY=test/release GH_TOKEN=test-token GITHUB_STEP_SUMMARY="$root/summary"
export MOCK_STATE="$root/state.json"
printf '[]\n' > "$MOCK_STATE"
mkdir -p "$root/bin"
cat > "$root/bin/gh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
case "$1 $2" in
  'auth setup-git') ;;
  'pr list') cat "$MOCK_STATE" ;;
  'pr create')
    while (($#)); do
      case "$1" in
        --head) branch=$2; shift ;;
        --title) title=$2; shift ;;
      esac
      shift
    done
    sha=$(git ls-remote origin "refs/heads/$branch" | cut -f1)
    number=$(jq 'length + 1' "$MOCK_STATE")
    url="https://example.invalid/pull/$number"
    jq --arg branch "$branch" --arg title "$title" --arg sha "$sha" --arg url "$url" --argjson number "$number" \
      '. + [{number:$number,headRefName:$branch,headRefOid:$sha,baseRefName:"main",isCrossRepository:false,title:$title,url:$url}]' \
      "$MOCK_STATE" > "$MOCK_STATE.tmp"
    mv "$MOCK_STATE.tmp" "$MOCK_STATE"
    echo "$url"
    ;;
  'pr edit')
    number=$3
    branch=$(jq -r --argjson n "$number" '.[] | select(.number == $n) | .headRefName' "$MOCK_STATE")
    sha=$(git ls-remote origin "refs/heads/$branch" | cut -f1)
    jq --argjson n "$number" --arg sha "$sha" 'map(if .number == $n then .headRefOid = $sha else . end)' "$MOCK_STATE" > "$MOCK_STATE.tmp"
    mv "$MOCK_STATE.tmp" "$MOCK_STATE"
    ;;
  'pr view')
    jq -r --argjson n "$3" '.[] | select(.number == $n) | "OPEN " + .headRefOid' "$MOCK_STATE"
    ;;
  'pr close')
    jq --argjson n "$3" 'map(select(.number != $n))' "$MOCK_STATE" > "$MOCK_STATE.tmp"
    mv "$MOCK_STATE.tmp" "$MOCK_STATE"
    ;;
  *) echo "Unexpected gh command: $*" >&2; exit 1 ;;
esac
EOF
chmod +x "$root/bin/gh"
export PATH="$root/bin:$PATH"

git init -q --bare "$root/remote.git"
git init -q -b main "$root/work"
cd "$root/work"
git config user.name 'Release test'
git config user.email 'release@example.invalid'
git remote add origin "$root/remote.git"
mkdir -p scripts src/shared/core changelog
cp "$repo_root"/scripts/{check-version.ts,release-bump.ts,prepare-release-pr.sh} scripts/
cp "$repo_root/src/shared/core/semver.ts" src/shared/core/
printf '{"type":"module"}\n' > package.json
printf '0.10.0\n' > VERSION
printf '# Changelog\n\n## 0.10.0\n\n- Previous release.\n' > CHANGELOG.md
printf '# Pending notes\n' > changelog/README.md
commit_main() {
  git add -A
  git commit -qm "$1"
  git push -q origin main
}
run_release() {
  # Workflow uses detached HEAD; never prepare directly on the local main branch.
  git checkout -q --detach origin/main
  bash scripts/prepare-release-pr.sh || return $?
  git reset --hard -q
  git checkout -q main
}
commit_main initial

# Empty queue works even without a token; no PR or branch created.
GH_TOKEN='' run_release
[[ "$(jq 'length' "$MOCK_STATE")" == 0 ]]
printf -- '- [#1] Fix a bug.\n' > changelog/patch-fix.md
commit_main patch

# Missing token fails before a push.
if GH_TOKEN='' run_release; then exit 1; fi
git checkout -q main
[[ -z "$(git ls-remote --heads origin 'refs/heads/release/*')" ]]

run_release
first=$(git ls-remote origin refs/heads/release/v0.10.1 | cut -f1)
[[ -n "$first" && "$(jq 'length' "$MOCK_STATE")" == 1 ]]
run_release
[[ "$(git ls-remote origin refs/heads/release/v0.10.1 | cut -f1)" == "$first" ]]
[[ "$(jq 'length' "$MOCK_STATE")" == 1 ]]

# Same bump refreshes the existing PR and consumes new notes.
printf -- '- [#2] Fix another bug.\n' > changelog/patch-another.md
commit_main another
run_release
second=$(git ls-remote origin refs/heads/release/v0.10.1 | cut -f1)
[[ "$second" != "$first" && "$(jq 'length' "$MOCK_STATE")" == 1 ]]
[[ "$(jq -r '.[0].number' "$MOCK_STATE")" == 1 ]]
git fetch -q origin refs/heads/release/v0.10.1
[[ "$(git rev-parse FETCH_HEAD^)" == "$(git rev-parse main)" ]]
git show FETCH_HEAD:CHANGELOG.md | grep -F -- '- [#2] Fix another bug.'

# A higher bump opens a replacement and closes the validated stale PR.
printf -- '- [#3] Add a feature.\n' > changelog/minor-feature.md
commit_main minor
run_release
[[ "$(jq 'length' "$MOCK_STATE")" == 1 ]]
[[ "$(jq -r '.[0].headRefName' "$MOCK_STATE")" == release/v0.11.0 ]]
git fetch -q origin refs/heads/release/v0.11.0
[[ "$(git show FETCH_HEAD:VERSION)" == 0.11.0 ]]

# A branch with non-release changes must not be overwritten.
git checkout -q --detach FETCH_HEAD
printf 'unrelated\n' > unrelated.txt
git add unrelated.txt
git commit -qm unrelated
git push -q origin HEAD:refs/heads/release/v0.11.0
bad=$(git rev-parse HEAD)
jq --arg sha "$bad" '.[0].headRefOid = $sha' "$MOCK_STATE" > "$MOCK_STATE.tmp"
mv "$MOCK_STATE.tmp" "$MOCK_STATE"
git checkout -q main
if run_release; then exit 1; fi
[[ "$(git ls-remote origin refs/heads/release/v0.11.0 | cut -f1)" == "$bad" ]]
echo 'Release workflow regression tests passed.'
