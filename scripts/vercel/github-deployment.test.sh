#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
export PATH="$temp:$PATH"
export GITHUB_REPOSITORY=example/repo GH_TOKEN=mock GITHUB_SERVER_URL=https://github.com GITHUB_RUN_ID=123
export PR=78 EXPECTED_HEAD=0123456789abcdef0123456789abcdef01234567
export PREVIEW_URL=https://example-preview.vercel.app
export CALLS="$temp/calls" SCENARIO=publish
cat > "$temp/gh" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
echo "$*" >> "$CALLS"
shift # api
case "$*" in
  *'/pulls/78 '*)
    case "$SCENARIO" in
      stale) echo 'open other-head' ;;
      lookup-failure) exit 1 ;;
      reconcile) echo "closed $EXPECTED_HEAD" ;;
      *) echo "open $EXPECTED_HEAD" ;;
    esac ;;
  *'/pulls/79 '*) echo "open $EXPECTED_HEAD" ;;
  '--method POST repos/example/repo/deployments --input -')
    jq -e --arg sha "$EXPECTED_HEAD" '.ref == $sha and .environment == "preview-pr-78" and .auto_merge == false and .required_contexts == [] and .production_environment == false' >/dev/null
    echo '{"id":123}' ;;
  *'POST repos/example/repo/deployments/123/statuses '*state=success*)
    [[ "$*" == *"environment_url=$PREVIEW_URL"* && "$*" == *'auto_inactive=true'* ]]
    echo '{}' ;;
  'repos/example/repo/deployments/123')
    jq -n --arg sha "$EXPECTED_HEAD" '{sha:$sha,environment:"preview-pr-78",production_environment:false}' ;;
  'repos/example/repo/deployments/123/statuses?per_page=1')
    if [[ "$SCENARIO" == bad-url ]]; then
      echo '[{"state":"success","environment_url":"https://wrong.example"}]'
    else
      jq -n --arg url "$PREVIEW_URL" '[{state:"success",environment_url:$url}]'
    fi ;;
  *'deployments?per_page=100 '*) printf 'preview-pr-78\t123\npreview-pr-78\t124\npreview-pr-79\t125\n' ;;
  *'deployments/123/statuses?per_page=1 '*) echo success ;;
  *'deployments/124/statuses?per_page=1 '*) echo inactive ;;
  *'POST repos/example/repo/deployments/123/statuses '*state=inactive*) echo '{}' ;;
  *) echo "Unexpected gh invocation: $*" >&2; exit 1 ;;
esac
MOCK
chmod +x "$temp/gh"

bash -n github-deployment.sh
bash github-deployment.sh publish
grep -q 'environment_url=https://example-preview.vercel.app' "$CALLS"

: > "$CALLS"
SCENARIO=stale bash github-deployment.sh publish
if grep -q 'POST' "$CALLS"; then exit 1; fi

if SCENARIO=lookup-failure bash github-deployment.sh publish; then exit 1; fi
if SCENARIO=bad-url bash github-deployment.sh publish; then exit 1; fi

: > "$CALLS"
SCENARIO=reconcile bash github-deployment.sh reconcile
grep -q 'deployments/123/statuses.*state=inactive' "$CALLS"
if grep -q 'POST.*deployments/12[45]/statuses' "$CALLS"; then exit 1; fi
echo 'GitHub preview deployment tracking tests passed'
