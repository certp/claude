#!/usr/bin/env bash
set -euo pipefail

repo_root=$(git rev-parse --show-toplevel)
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT
export GITHUB_EVENT_NAME=workflow_dispatch GITHUB_REF=refs/heads/main GITHUB_REPOSITORY=test/redeploy
export GITHUB_OUTPUT="$root/output" MOCK_RELEASE="$root/release.json"
mkdir "$root/bin" "$root/repo"
cat > "$root/bin/gh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
[[ "$1 $2 $3" == "release view v1.2.3" ]]
cat "$MOCK_RELEASE"
EOF
chmod +x "$root/bin/gh"
export PATH="$root/bin:$PATH"
cd "$root/repo"
git init -q -b main
git config user.name 'Recovery test'
git config user.email 'recovery@example.invalid'
printf '1.2.3\n' > VERSION
git add VERSION
git commit -qm release
released=$(git rev-parse HEAD)
git tag -a v1.2.3 -m release
printf 'unreleased\n' > change
git add change
git commit -qm pending
printf '{"tagName":"v1.2.3","isDraft":false,"isPrerelease":false}\n' > "$MOCK_RELEASE"
resolve() { bash "$repo_root/scripts/resolve-production-redeploy.sh"; }
reject() {
  : > "$GITHUB_OUTPUT"
  if resolve; then echo "Unexpected recovery success" >&2; exit 1; fi
  [[ ! -s "$GITHUB_OUTPUT" ]]
}
: > "$GITHUB_OUTPUT"
resolve
grep -Fx "sha=$released" "$GITHUB_OUTPUT"
grep -Fx 'version=1.2.3' "$GITHUB_OUTPUT"
GITHUB_REF=refs/heads/feature reject
GITHUB_EVENT_NAME=push reject
printf '{"tagName":"v1.2.3","isDraft":true,"isPrerelease":false}\n' > "$MOCK_RELEASE"
reject
printf '{"tagName":"v1.2.3","isDraft":false,"isPrerelease":true}\n' > "$MOCK_RELEASE"
reject
printf '{"tagName":"v1.2.3","isDraft":false,"isPrerelease":false}\n' > "$MOCK_RELEASE"
git tag -d v1.2.3
reject
git checkout -qb unrelated "$released"
printf '0.0.1\n' > VERSION
git add VERSION
git commit -qm wrong-version
git tag v1.2.3
git checkout -q main
reject
# Even an ancestor tag must contain the matching VERSION.
printf '0.0.1\n' > VERSION
git add VERSION
git commit -qm wrong-version-on-main
git tag -f v1.2.3 HEAD
printf '1.2.3\n' > VERSION
git add VERSION
git commit -qm restore-version
reject
git tag -f v1.2.3 "$released"
# A newly bumped version without a published release must fail closed.
printf '1.2.4\n' > VERSION
reject
echo 'Production recovery regression tests passed.'
