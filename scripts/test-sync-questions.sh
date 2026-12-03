#!/usr/bin/env bash
set -euo pipefail

source "$(dirname "$0")/sync-questions.sh"

assert_equal() {
  [[ "$1" == "$2" ]] || { printf 'Expected %s, got %s\n' "$2" "$1" >&2; exit 1; }
}

assert_equal "$(next_version 0.9.1 0.9.1)" 0.9.2
assert_equal "$(next_version 0.9.2 0.9.1)" 0.9.2
assert_equal "$(next_version 1.0.0 0.9.1)" 1.0.0
assert_equal "$(next_version 0.9.9 0.9.10)" 0.9.11
if (next_version 01.0.0 0.9.1) >/dev/null 2>&1; then
  fail 'Invalid VERSION accepted.'
fi

# Test the approval checks without network calls.
export GITHUB_REPOSITORY=example/repo APPROVAL_ENV=question-sync-approval
export GITHUB_RUN_ATTEMPT=1 GITHUB_RUN_ID=123
gh() {
  case "$2" in
    */environments/*) printf '%s\n' "$RULES" ;;
    */approvals) printf '%s\n' "$APPROVALS" ;;
    *) return 1 ;;
  esac
}
RULES='{"protection_rules":[{"type":"required_reviewers","reviewers":[{"type":"User"}]}]}'
APPROVALS='[{"state":"approved","environments":[{"name":"question-sync-approval"}]}]'
verify_approval
APPROVALS='[]'
if (verify_approval) >/dev/null 2>&1; then
  fail 'Missing approval accepted.'
fi
APPROVALS='[{"state":"approved","environments":[{"name":"other"}]}]'
if (verify_approval) >/dev/null 2>&1; then
  fail 'Approval for unrelated environment accepted.'
fi
APPROVALS='[{"state":"approved","environments":[{"name":"question-sync-approval"}]}]'
RULES='{"protection_rules":[]}'
if (verify_approval) >/dev/null 2>&1; then
  fail 'Missing required reviewers accepted.'
fi
RULES='{"protection_rules":[{"type":"required_reviewers","reviewers":[{"type":"User"}]}]}'
GITHUB_RUN_ATTEMPT=2
if (verify_approval) >/dev/null 2>&1; then
  fail 'Reused run approval accepted.'
fi

printf 'Question sync version and approval checks passed.\n'
