#!/usr/bin/env bash
# Smoke-test the custom-frameworks API surface shipped in PRs #88, #89, #90.
#
# Run:
#   bash scripts/smoke-test-custom-frameworks.sh
#
# What it tests (without needing real auth):
# - The 7 new endpoints exist (HTTP != 404)
# - They reject unauthenticated requests (HTTP 401, not 200)
# - Their DTOs validate (HTTP 400 on bad payload — needs auth set, see below)
#
# What it does NOT test (requires a real session cookie + org id):
# - Successful create / link flows
# - Cross-tenant isolation
# - Permission gating (who can create vs update)
#
# To run the auth-required parts, export:
#   export MATPROOF_COOKIE="matproof-jwt=...; better-auth.session_token=..."
#   export MATPROOF_ORG_ID="org_..."
# (Copy from your browser devtools while logged into app.matproof.com.)

set -euo pipefail

API="${API:-https://api.matproof.com}"
COOKIE="${MATPROOF_COOKIE:-}"
ORG="${MATPROOF_ORG_ID:-}"

PASS=0
FAIL=0

probe() {
  local name="$1"
  local expected="$2"
  shift 2
  local code
  code=$(curl -s -o /dev/null -w "%{http_code}" "$@")
  if [[ "$code" == "$expected" ]]; then
    echo "  PASS  $name (HTTP $code)"
    PASS=$((PASS+1))
  else
    echo "  FAIL  $name (HTTP $code, expected $expected)"
    FAIL=$((FAIL+1))
  fi
}

echo "=== matproof API up? ==="
probe "GET /up"                   200  "$API/up"

echo
echo "=== Anonymous probes: endpoint exists + auth-guarded ==="
echo "(401 = correct: endpoint exists, rejects unauth)"
probe "POST /v1/frameworks/custom"                  401 -X POST -H 'Content-Type: application/json' -d '{}' "$API/v1/frameworks/custom"
probe "POST /v1/frameworks/abc/requirements"         401 -X POST -H 'Content-Type: application/json' -d '{}' "$API/v1/frameworks/abc/requirements"
probe "POST /v1/frameworks/abc/requirements/link"    401 -X POST -H 'Content-Type: application/json' -d '{}' "$API/v1/frameworks/abc/requirements/link"
probe "POST .../requirements/x/controls/link"        401 -X POST -H 'Content-Type: application/json' -d '{}' "$API/v1/frameworks/abc/requirements/x/controls/link"
probe "POST /v1/controls/abc/policies/link"          401 -X POST -H 'Content-Type: application/json' -d '{}' "$API/v1/controls/abc/policies/link"
probe "POST /v1/controls/abc/tasks/link"             401 -X POST -H 'Content-Type: application/json' -d '{}' "$API/v1/controls/abc/tasks/link"
probe "POST /v1/controls/abc/requirements/link"      401 -X POST -H 'Content-Type: application/json' -d '{}' "$API/v1/controls/abc/requirements/link"

if [[ -n "$COOKIE" && -n "$ORG" ]]; then
  echo
  echo "=== Authenticated DTO-validation probes (bad payload → 400) ==="
  H_AUTH=(-H "Cookie: $COOKIE" -H "X-Organization-Id: $ORG" -H 'Content-Type: application/json')

  probe "POST /v1/frameworks/custom — empty body"           400 -X POST "${H_AUTH[@]}" -d '{}' "$API/v1/frameworks/custom"
  probe "POST /v1/frameworks/abc/requirements — empty body" 400 -X POST "${H_AUTH[@]}" -d '{}' "$API/v1/frameworks/abc/requirements"
  probe "POST .../requirements/link — wrong field"          400 -X POST "${H_AUTH[@]}" -d '{"foo":[]}' "$API/v1/frameworks/abc/requirements/link"
  probe "POST .../controls/abc/policies/link — empty array" 400 -X POST "${H_AUTH[@]}" -d '{"policyIds":[]}' "$API/v1/controls/abc/policies/link"

  echo
  echo "=== Live happy-path (will create real data — comment out if undesired) ==="
  echo "Skipped by default. Uncomment in the script and supply a real frameworkInstanceId / controlId."
else
  echo
  echo "=== Skipped authenticated probes ==="
  echo "Set MATPROOF_COOKIE and MATPROOF_ORG_ID to run them."
fi

echo
echo "=== Summary ==="
echo "  $PASS pass / $FAIL fail"
[[ "$FAIL" -eq 0 ]]
