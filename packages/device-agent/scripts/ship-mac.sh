#!/usr/bin/env bash
#
# Build, notarize, staple and publish the macOS device agent.
#
# Why this exists: the hand-run sequence in CLAUDE.md (package:mac -> notarytool
# -> stapler -> scp) silently produces a BROKEN update manifest. electron-builder
# writes latest-mac.yml during package:mac, i.e. BEFORE stapling — and stapling
# appends the notarization ticket to each DMG, changing its size and sha512. The
# published manifest then advertises hashes that no longer match the published
# files. electron-updater downloads the .zip (which is not stapled) so the
# auto-update still works, which is exactly why this went unnoticed.
#
# This script regenerates the manifest hashes AFTER stapling, then verifies the
# published files against the published manifest before declaring success.
#
# Usage:  ./scripts/ship-mac.sh            (build, sign, notarize, staple, upload, verify)
#         ./scripts/ship-mac.sh --no-upload
#
set -euo pipefail

HOST="root@<SERVER_IP>"
DEST="/opt/fleet/installers"
BASE_URL="https://agents.matproof.com/installers"
TEAM_ID="P349X8N4CZ"
OP_ITEM="eg3n2wignmphjrbzdgzy464jny" # 1Password: Apple Developer Program (team P349X8N4CZ)

cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./package.json').version")
UPLOAD=1
[[ "${1:-}" == "--no-upload" ]] && UPLOAD=0

say() { printf '\n\033[1m==> %s\033[0m\n' "$1"; }
die() { printf '\n\033[31mFAIL: %s\033[0m\n' "$1" >&2; exit 1; }

say "Shipping device agent $VERSION"

# ── Credentials ───────────────────────────────────────────────────────────────
APPLE_ID=$(op item get "$OP_ITEM" --fields apple_id_email --reveal 2>/dev/null) \
  || die "cannot read Apple ID from 1Password (run: op signin)"
APPLE_APP_SPECIFIC_PASSWORD=$(op item get "$OP_ITEM" --fields app_specific_password --reveal 2>/dev/null) \
  || die "cannot read app-specific password from 1Password"
export APPLE_ID APPLE_APP_SPECIFIC_PASSWORD
export APPLE_TEAM_ID="$TEAM_ID"

security find-identity -v -p codesigning | grep -q "$TEAM_ID" \
  || die "no Developer ID signing identity for team $TEAM_ID in the keychain"

# ── Compile. package:mac ONLY packages — it does not compile. Skipping this
#    step silently ships whatever dist/ happens to be lying around: 0.0.5 and
#    0.0.6 were both published from a dist/ dated 1 May, so they carried none of
#    the June browser-extension work despite the version bump. Every check
#    passed, because every check verified the packaging and not the payload.
say "Compiling (electron-vite build)"
rm -rf release dist
bun run build || die "build failed"
[[ -f dist/main/index.js ]] || die "build produced no dist/main/index.js"

# Fail loudly if the compiled bundle is missing code we know must be in it.
# A stale-dist ship looks identical to a good one from the outside.
say "Checking the bundle actually contains the current source"
for sym in collectBrowserExtensions collectSafariExtensions pluginkit browser_extension; do
  grep -q "$sym" dist/main/index.js || die "dist/main/index.js has no '$sym' — stale or partial build"
  echo "  $sym present"
done

say "Packaging + signing"
bun run package:mac || die "package:mac failed"

for a in arm64 x64; do
  [[ -f "release/Matproof-Device-Agent-$VERSION-$a.dmg" ]] || die "missing $a DMG — build produced nothing"
done

# Verify the payload INSIDE the packaged app, not just next to it. Checking dist/
# alone is not enough — dist/ can be correct while an older bundle is packaged.
# NOTE: `asar extract-file` takes no destination; it writes ./<basename> into the
# CWD. Hence the temp dir.
say "Verifying the packaged app carries that bundle"
app="$PWD/release/mac-arm64/Matproof Device Agent.app"
[[ -d "$app" ]] || die "packaged app not found at $app"
asar_check=$(mktemp -d)
(
  cd "$asar_check"
  npx --yes @electron/asar extract-file "$app/Contents/Resources/app.asar" dist/main/index.js 2>/dev/null
)
[[ -s "$asar_check/index.js" ]] || die "could not read dist/main/index.js out of app.asar"
for sym in collectSafariExtensions collectBrowserExtensions pluginkit; do
  grep -q "$sym" "$asar_check/index.js" \
    || die "the packaged app.asar does NOT contain '$sym' — an old bundle was packaged"
done
rm -rf "$asar_check"
echo "  app.asar carries the current bundle"

# ── Notarize + staple the DMGs (package:mac notarizes the .app, not the DMG) ──
for a in arm64 x64; do
  dmg="release/Matproof-Device-Agent-$VERSION-$a.dmg"
  say "Notarizing $a"
  xcrun notarytool submit "$dmg" --apple-id "$APPLE_ID" \
    --password "$APPLE_APP_SPECIFIC_PASSWORD" --team-id "$TEAM_ID" --wait \
    | tee /tmp/notarize-$a.log
  grep -q "status: Accepted" /tmp/notarize-$a.log || die "$a was not Accepted by notarization"
  xcrun stapler staple "$dmg" || die "stapling $a failed"
  xcrun stapler validate "$dmg" >/dev/null || die "$a has no stapled ticket after stapling"
done

# ── Rewrite the manifest hashes, which stapling just invalidated ──────────────
say "Regenerating latest-mac.yml (stapling changed the DMGs)"
node - "$VERSION" <<'NODE'
const { createHash } = require('node:crypto');
const { readFileSync, writeFileSync, statSync } = require('node:fs');
const version = process.argv[2];
const path = 'release/latest-mac.yml';
let yml = readFileSync(path, 'utf8');
for (const arch of ['arm64', 'x64']) {
  const file = `Matproof-Device-Agent-${version}-${arch}.dmg`;
  const buf = readFileSync(`release/${file}`);
  const sha = createHash('sha512').update(buf).digest('base64');
  const size = statSync(`release/${file}`).size;
  const re = new RegExp(`(url: ${file.replace(/\./g, '\\.')}\\n\\s+sha512: )[^\\n]+(\\n\\s+size: )\\d+`);
  if (!re.test(yml)) throw new Error(`no manifest entry for ${file}`);
  yml = yml.replace(re, `$1${sha}$2${size}`);
}
writeFileSync(path, yml);
console.log('manifest hashes rewritten post-staple');
NODE

# ── Local consistency gate: manifest must describe the files we are shipping ──
say "Verifying manifest against local artefacts"
for a in arm64 x64; do
  for ext in dmg zip; do
    f="Matproof-Device-Agent-$VERSION-$a.$ext"
    m=$(grep -A2 "url: $f$" release/latest-mac.yml | awk '/size:/{print $2}')
    r=$(stat -f%z "release/$f")
    [[ "$m" == "$r" ]] || die "$f: manifest says $m bytes, file is $r"
  done
done
echo "  manifest matches all four artefacts"

[[ "$UPLOAD" == "1" ]] || { say "--no-upload: stopping before publish"; exit 0; }

# ── Publish. Older versions stay: installed agents update from their own URL ──
say "Uploading to $HOST:$DEST"
scp release/Matproof-Device-Agent-$VERSION-*.dmg \
    release/Matproof-Device-Agent-$VERSION-*.zip \
    release/*.blockmap release/latest-mac.yml "$HOST:$DEST/"

# ── Post-publish gate: check what is actually being served, not what we sent ──
say "Verifying published artefacts"
served=$(curl -fsS "$BASE_URL/latest-mac.yml") || die "manifest not served"
grep -q "version: $VERSION" <<<"$served" || die "served manifest is not $VERSION"
for a in arm64 x64; do
  for ext in dmg zip; do
    f="Matproof-Device-Agent-$VERSION-$a.$ext"
    code=$(curl -s -o /dev/null -w '%{http_code}' -I "$BASE_URL/$f")
    [[ "$code" == "200" ]] || die "$f returns HTTP $code"
    m=$(grep -A2 "url: $f$" <<<"$served" | awk '/size:/{print $2}')
    s=$(curl -sI "$BASE_URL/$f" | awk '/[Cc]ontent-[Ll]ength/{gsub(/[^0-9]/,"",$2); print $2}')
    [[ "$m" == "$s" ]] || die "$f: served manifest says $m, served file is $s"
    echo "  $f  200  $s bytes  matches manifest"
  done
done

say "$VERSION published and verified"
echo "Remember: bump AGENT_VERSION in apps/app/.../people/devices/components/DeviceAgentEmptyState.tsx"
