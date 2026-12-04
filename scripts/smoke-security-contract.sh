#!/usr/bin/env bash
#
# Post-deploy security contract test.
#
# WHY THIS EXISTS
#
# The existing smoke test asks "did the service return 2xx". Every security
# failure found on 2026-07-29 would have passed it:
#
#   - ten controllers reachable with no credentials at all
#   - `connections` guarded on 1 of its 12 routes
#   - `cloud-security/scan` carrying @RequirePermission with no guard to enforce it
#   - an authenticated caller reading another org's data
#
# All of them returned 2xx. All of them were found by hand with curl, after
# deploy. Unit tests were green throughout — Jest never boots the app, so it
# cannot tell you whether a route is actually reachable.
#
# This script asserts *behaviour* against a running deployment: what must be
# refused, and what must keep working. It runs unauthenticated, so it needs no
# secrets and can gate every deploy.
#
# Usage:  BASE_URL=https://staging-api.matproof.com ./scripts/smoke-security-contract.sh
set -uo pipefail

BASE_URL="${BASE_URL:?set BASE_URL, e.g. https://staging-api.matproof.com}"
FAILED=0

# Endpoints that must NEVER answer an unauthenticated caller. Each entry is a
# path that was open in production on 2026-07-29 (PR #292). A regression here
# means customer data or credentials are exposed again.
MUST_BE_401=(
  "/v1/integrations/oauth-apps"
  "/v1/integrations/ai-agent-credentials"
  "/v1/integrations/connections"
  "/v1/integrations/connections/providers"
  "/v1/integrations/oauth/availability?providerSlug=github"
  "/v1/integrations/checks/providers/aws"
  "/v1/integrations/variables/providers/aws"
  "/v1/knowledge-base/documents"
  "/v1/evidence-templates/example.json"
  "/v1/ai-systems"
  "/v1/tasks"
  "/v1/policies"
)

# Endpoints that must KEEP working without credentials. A guard applied too
# broadly is also an outage — health checks and the public trust portal have to
# stay reachable.
MUST_STAY_PUBLIC=(
  "/v1/health"
)

req() { curl -s -o /dev/null -w "%{http_code}" --max-time 15 "$1" 2>/dev/null || echo "000"; }

echo "Security contract: $BASE_URL"
echo ""
echo "1. Unauthenticated requests must be refused"
for path in "${MUST_BE_401[@]}"; do
  code=$(req "$BASE_URL$path")
  # 401 is the expected answer. 403/404 also mean "refused" and are acceptable;
  # 2xx means the handler ran for an anonymous caller, which is the bug.
  if [ "$code" = "401" ] || [ "$code" = "403" ]; then
    printf "   ok   %-3s %s\n" "$code" "$path"
  elif [ "$code" = "000" ]; then
    printf "   WARN unreachable %s (network, not a contract failure)\n" "$path"
  else
    printf "   FAIL %-3s %s  <-- answered an anonymous caller\n" "$code" "$path"
    FAILED=1
  fi
done

echo ""
echo "2. Public endpoints must keep working"
for path in "${MUST_STAY_PUBLIC[@]}"; do
  code=$(req "$BASE_URL$path")
  if [ "$code" -ge 200 ] && [ "$code" -lt 400 ]; then
    printf "   ok   %-3s %s\n" "$code" "$path"
  else
    printf "   FAIL %-3s %s  <-- guard applied too broadly\n" "$code" "$path"
    FAILED=1
  fi
done

echo ""
if [ "$FAILED" -ne 0 ]; then
  echo "SECURITY CONTRACT FAILED — do not promote this build."
  exit 1
fi
echo "Security contract passed."
