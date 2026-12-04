#!/usr/bin/env bash
# packages/device-agent/scripts/release.sh
#
# One-shot agent release: build → notarize → staple → upload.
# Run from `packages/device-agent/`. Reads version from package.json.
#
# Required env:
#   APPLE_ID                       Apple ID email
#   APPLE_APP_SPECIFIC_PASSWORD    App-specific password from appleid.apple.com
#   APPLE_TEAM_ID                  Defaults to P349X8N4CZ
#
# Optional env:
#   FLEET_HOST                     Defaults to root@<SERVER_IP>
#   FLEET_PATH                     Defaults to /opt/fleet/installers/
#   SKIP_BUILD                     Set to skip electron-vite + electron-builder
#   SKIP_UPLOAD                    Set to skip the scp at the end (dry-run)

set -euo pipefail

cd "$(dirname "$0")/.."

VERSION=$(node -p "require('./package.json').version")
APPLE_TEAM_ID="${APPLE_TEAM_ID:-P349X8N4CZ}"
FLEET_HOST="${FLEET_HOST:-root@<SERVER_IP>}"
FLEET_PATH="${FLEET_PATH:-/opt/fleet/installers/}"

if [[ -z "${APPLE_ID:-}" || -z "${APPLE_APP_SPECIFIC_PASSWORD:-}" ]]; then
  echo "ERROR: set APPLE_ID and APPLE_APP_SPECIFIC_PASSWORD" >&2
  exit 1
fi

echo "→ Releasing agent v${VERSION}"
echo "  team:  ${APPLE_TEAM_ID}"
echo "  host:  ${FLEET_HOST}:${FLEET_PATH}"

if [[ -z "${SKIP_BUILD:-}" ]]; then
  echo "→ Building (electron-vite)..."
  bun run build

  echo "→ Packaging (electron-builder, signing + notarize)..."
  APPLE_TEAM_ID="${APPLE_TEAM_ID}" \
  APPLE_ID="${APPLE_ID}" \
  APPLE_APP_SPECIFIC_PASSWORD="${APPLE_APP_SPECIFIC_PASSWORD}" \
    bun run package:mac
fi

echo "→ Notarizing DMGs..."
for arch in arm64 x64; do
  dmg="release/Matproof-Device-Agent-${VERSION}-${arch}.dmg"
  if [[ ! -f "$dmg" ]]; then
    echo "  skipping (not built): $dmg"
    continue
  fi
  echo "  submitting $dmg"
  xcrun notarytool submit "$dmg" \
    --apple-id "$APPLE_ID" \
    --password "$APPLE_APP_SPECIFIC_PASSWORD" \
    --team-id "$APPLE_TEAM_ID" \
    --wait
  echo "  stapling $dmg"
  xcrun stapler staple "$dmg"
done

if [[ -n "${SKIP_UPLOAD:-}" ]]; then
  echo "→ SKIP_UPLOAD set — done. Files in release/."
  exit 0
fi

echo "→ Uploading to ${FLEET_HOST}:${FLEET_PATH}..."
# Auto-update artifacts (latest-mac.yml + zip + blockmap) AND the DMGs.
shopt -s nullglob
files=(
  release/Matproof-Device-Agent-${VERSION}-*.dmg
  release/Matproof-Device-Agent-${VERSION}-*.zip
  release/Matproof-Device-Agent-${VERSION}-*.blockmap
  release/latest-mac.yml
)
shopt -u nullglob

if [[ ${#files[@]} -eq 0 ]]; then
  echo "ERROR: no release artifacts found" >&2
  exit 1
fi

scp "${files[@]}" "${FLEET_HOST}:${FLEET_PATH}"

echo "✓ Agent v${VERSION} released."
echo "  Verify: curl -sI https://agents.matproof.com/installers/Matproof-Device-Agent-${VERSION}-arm64.dmg | head -1"
echo "  Auto-update manifest: https://agents.matproof.com/installers/latest-mac.yml"
