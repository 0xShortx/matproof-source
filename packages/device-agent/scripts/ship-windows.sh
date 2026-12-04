#!/usr/bin/env bash
#
# Build, sign and publish the Windows device agent on an Azure VM.
#
# Why a VM: the Windows installer cannot be produced on this Mac. electron-builder's
# 32-bit rcedit crashes under qemu in the wine container (assertion in anon_mmap_fixed),
# and Azure Trusted Signing requires native Windows — the linux/wine path can only ever
# produce an unsigned exe. GitHub-hosted runners are suspended for the org, so the
# repo's windows-latest job cannot run either.
#
# Everything here is gated: each step verifies its own result and aborts. An earlier
# hand-run of these steps reported "source uploaded" while the storage account had
# failed to create, because nothing checked.
#
# Usage:  ./scripts/ship-windows.sh              build, sign, download, verify
#         ./scripts/ship-windows.sh --publish    also upload to the installer host
#         ./scripts/ship-windows.sh --teardown   delete the VM + storage and exit
#
set -euo pipefail

RG="matproof"
VM="winbuild"
LOC="northeurope"
HOST="root@<SERVER_IP>"
DEST="/opt/fleet/installers"
BASE_URL="https://agents.matproof.com/installers"
OP_ITEM="nqthitsae77ogdovniqdo62efq" # 1Password: Matproof Azure Artifact Signing

cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./package.json').version")
EXE="Matproof-Device-Agent-$VERSION-setup.exe"

say() { printf '\n\033[1m==> %s\033[0m\n' "$1"; }
die() { printf '\n\033[31mFAIL: %s\033[0m\n' "$1" >&2; exit 1; }

# Run a PowerShell script on the VM, print its output, and fail on a non-zero
# exit. az vm run-command returns 0 even when the script inside fails, so the
# script must echo a sentinel and we must check for it — otherwise every step
# "succeeds".
vmrun() {
  local label="$1" script="$2" out
  out=$(az vm run-command invoke -g "$RG" -n "$VM" --command-id RunPowerShellScript \
        --scripts "$script" --only-show-errors -o json 2>&1) || die "$label: az call failed"
  python3 - "$out" <<'PY'
import json, sys
try:
    d = json.loads(sys.argv[1])
except Exception:
    print(sys.argv[1][:800]); sys.exit(0)
for m in d.get('value', []):
    print(m.get('message', '')[:4000])
PY
  grep -q '__STEP_OK__' <<<"$out" || die "$label: script did not reach __STEP_OK__ (see output above)"
}

if [[ "${1:-}" == "--teardown" ]]; then
  say "Tearing down build infrastructure"
  # Order matters: the NIC pins the IP and subnet, the VM pins the NIC.
  az vm delete -g "$RG" -n "$VM" --yes --only-show-errors || true
  az network nic delete -g "$RG" -n "${VM}VMNic" --only-show-errors || true
  az network public-ip delete -g "$RG" -n "${VM}PublicIP" --only-show-errors || true
  az network vnet delete -g "$RG" -n "${VM}VNET" --only-show-errors || true
  az network nsg delete -g "$RG" -n "${VM}NSG" --only-show-errors || true
  az disk list -g "$RG" --query "[?starts_with(name,'${VM}_')].name" -o tsv 2>/dev/null \
    | while read -r d; do az disk delete -g "$RG" -n "$d" --yes --only-show-errors || true; done
  az storage account list -g "$RG" --query "[?starts_with(name,'mpbuild')].name" -o tsv 2>/dev/null \
    | while read -r s; do az storage account delete -g "$RG" -n "$s" --yes --only-show-errors || true; done

  # Verify rather than announce. An earlier version printed "Torn down" while
  # the VNET and NSG were still there. DM-Matproof (the code-signing account and
  # its certificate profile) must survive — it is not build infrastructure.
  left=$(az resource list -g "$RG" --query "[?starts_with(name,'${VM}') || starts_with(name,'mpbuild')].name" -o tsv 2>/dev/null)
  if [[ -n "$left" ]]; then
    printf '\n\033[31mStill present:\033[0m\n%s\n' "$left" >&2
    exit 1
  fi
  say "Torn down — nothing left"
  exit 0
fi

say "Building Windows agent $VERSION"

# ── Signing credentials. Without a real profile the build silently produces an
#    UNSIGNED exe (electron-builder skips azureSignOptions), so gate on it here.
AZURE_TENANT_ID=$(op item get "$OP_ITEM" --fields AZURE_TENANT_ID --reveal 2>/dev/null) || die "1Password: no AZURE_TENANT_ID"
AZURE_CLIENT_ID=$(op item get "$OP_ITEM" --fields AZURE_CLIENT_ID --reveal 2>/dev/null) || die "1Password: no AZURE_CLIENT_ID"
AZURE_CLIENT_SECRET=$(op item get "$OP_ITEM" --fields AZURE_CLIENT_SECRET --reveal 2>/dev/null) || die "1Password: no AZURE_CLIENT_SECRET"
AZURE_CODE_SIGNING_PROFILE=$(op item get "$OP_ITEM" --fields AZURE_CODE_SIGNING_PROFILE --reveal 2>/dev/null) || die "1Password: no AZURE_CODE_SIGNING_PROFILE"

[[ "$AZURE_CODE_SIGNING_PROFILE" =~ ^[A-Za-z0-9-]+$ ]] \
  || die "AZURE_CODE_SIGNING_PROFILE is not a profile name: '$AZURE_CODE_SIGNING_PROFILE'"

say "Checking the certificate profile actually exists"
SUB=$(az account show --query id -o tsv) || die "not logged in to Azure"
prof=$(az rest --method get --url \
  "https://management.azure.com/subscriptions/$SUB/resourceGroups/$RG/providers/Microsoft.CodeSigning/codeSigningAccounts/DM-Matproof/certificateProfiles/$AZURE_CODE_SIGNING_PROFILE?api-version=2024-09-30-preview" \
  2>/dev/null) || die "certificate profile '$AZURE_CODE_SIGNING_PROFILE' does not exist — signing would be skipped"
grep -q '"status": "Active"' <<<"$prof" || die "certificate profile is not Active"
echo "  profile $AZURE_CODE_SIGNING_PROFILE is Active"

# ── VM. Created on demand and destroyed by --teardown: a running D4s_v4 Windows
#    box is ~$291/month and we build Windows a handful of times a year, so
#    keeping one parked costs more than the ~8 minutes it takes to make one.
#    DSv4 is deliberate — the DSv5 family has 0 quota on this subscription (that
#    single fact was misread as "no quota anywhere" and blocked Windows for weeks).
if ! az vm show -g "$RG" -n "$VM" -o none 2>/dev/null; then
  say "Creating build VM (none exists)"
  PW="Mp$(openssl rand -base64 18 | tr -d '/+=' | head -c 20)!7"
  az vm create -g "$RG" -n "$VM" \
    --image MicrosoftWindowsServer:WindowsServer:2022-datacenter-azure-edition:latest \
    --size Standard_D4s_v4 --admin-username mpbuild --admin-password "$PW" \
    --location "$LOC" --public-ip-sku Standard --nsg-rule NONE --os-disk-size-gb 128 \
    --only-show-errors -o none || die "VM create failed"
  unset PW  # never needed again: every command goes through az vm run-command
  echo "  created $VM"
else
  az vm start -g "$RG" -n "$VM" --only-show-errors -o none 2>/dev/null || true
  echo "  VM $VM is up"
fi

# ── Source transfer. Storage account is created here (not reused) so the SAS is
#    short-lived and the whole thing is torn down afterwards.
say "Packaging source"
# packages/tsconfig is NOT optional: the root tsconfig extends
# @matproof/tsconfig/base.json and design-system extends ../tsconfig/
# react-library.json. Leaving it out builds main + preload fine and only fails
# on the renderer, which reads as an unrelated vite error.
tar --exclude='node_modules' --exclude='release' --exclude='out' --exclude='dist' \
    -czf /tmp/agent-src.tgz -C ../.. \
    packages/device-agent packages/design-system packages/tsconfig \
    package.json bun.lock bunfig.toml tsconfig.json turbo.json \
  || die "tar failed"
[[ -s /tmp/agent-src.tgz ]] || die "source tarball is empty"
tar -tzf /tmp/agent-src.tgz | grep -q 'packages/tsconfig/react-library.json' \
  || die "tarball is missing packages/tsconfig — the renderer build would fail"
echo "  $(du -h /tmp/agent-src.tgz | cut -f1)"

say "Uploading source"
# Microsoft.Storage is NOT registered on this subscription by default, and the
# failure surfaces as "SubscriptionNotFound" — which reads like the subscription
# is gone rather than the provider being off.
az provider register -n Microsoft.Storage --wait --only-show-errors 2>/dev/null || true

# Reuse an existing build storage account. Creating a fresh one per run left 8
# orphaned accounts behind across one afternoon of retries.
SA=$(az storage account list -g "$RG" --query "[?starts_with(name,'mpbuild')].name" -o tsv 2>/dev/null | head -1)
if [[ -z "$SA" ]]; then
  SA="mpbuild$(openssl rand -hex 4)"
  az storage account create -g "$RG" -n "$SA" -l "$LOC" --sku Standard_LRS --only-show-errors -o none \
    || die "storage account create failed"
  echo "  created $SA"
else
  echo "  reusing $SA"
fi
KEY=$(az storage account keys list -g "$RG" -n "$SA" --query "[0].value" -o tsv) || die "cannot read storage key"
az storage container create --account-name "$SA" --account-key "$KEY" -n src --only-show-errors -o none \
  || die "container create failed"
az storage blob upload --account-name "$SA" --account-key "$KEY" -c src -f /tmp/agent-src.tgz \
  -n agent-src.tgz --overwrite --only-show-errors -o none || die "source upload failed"
EXPIRY=$(date -u -v+3H '+%Y-%m-%dT%H:%MZ' 2>/dev/null || date -u -d '+3 hours' '+%Y-%m-%dT%H:%MZ')
SAS=$(az storage blob generate-sas --account-name "$SA" --account-key "$KEY" -c src -n agent-src.tgz \
  --permissions r --expiry "$EXPIRY" -o tsv) || die "SAS generation failed"
SRC_URL="https://$SA.blob.core.windows.net/src/agent-src.tgz?$SAS"
curl -fsI "$SRC_URL" >/dev/null || die "uploaded source is not fetchable — the VM would fail too"
echo "  source is fetchable"

# ── Build on the VM ───────────────────────────────────────────────────────────
say "Installing toolchain on the VM"
# 'Continue', not 'Stop': npm and bun both write progress to stderr, which
# PowerShell would otherwise promote to a terminating NativeCommandError.
#
# bun MUST come from the official installer, not `npm install -g bun`. The npm
# package installs a shim that routes through node; `bun --version` still works,
# so it looks installed — but when electron-builder spawns bun as a child
# process the shim hands bun.exe to node, which tries to parse the PE binary as
# JavaScript and dies with "MZ... Invalid or unexpected token".
vmrun "toolchain" '
$ErrorActionPreference = "Continue"
if (-not (Test-Path "C:\Program Files\nodejs\node.exe")) {
  Invoke-WebRequest "https://nodejs.org/dist/v22.14.0/node-v22.14.0-x64.msi" -OutFile "$env:TEMP\node.msi" -UseBasicParsing
  Start-Process msiexec.exe -ArgumentList "/i","$env:TEMP\node.msi","/quiet","/norestart" -Wait
}
$env:Path = "C:\Program Files\nodejs;" + $env:Path
node --version

# Remove any npm-installed bun shim — it shadows the real binary on PATH.
npm uninstall -g bun 2>&1 | Out-Null

$bunExe = "$env:USERPROFILE\.bun\bin\bun.exe"
if (-not (Test-Path $bunExe)) {
  $env:BUN_INSTALL = "$env:USERPROFILE\.bun"
  Invoke-RestMethod https://bun.sh/install.ps1 | Invoke-Expression
}
if (-not (Test-Path $bunExe)) { Write-Output "bun.exe missing after install"; exit 1 }

# Prove it is a real executable, not a node shim: a shim would fail here the
# same way it failed inside electron-builder.
$out = & $bunExe --version 2>&1 | Out-String
Write-Output "bun: $($out.Trim())"
if ($LASTEXITCODE -ne 0) { Write-Output "bun.exe not executable"; exit 1 }
Write-Output "__STEP_OK__"
'

say "Fetching source onto the VM"
vmrun "source" "
\$ErrorActionPreference = 'Stop'
Remove-Item -Recurse -Force C:\build -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path C:\build | Out-Null
Invoke-WebRequest '$SRC_URL' -OutFile C:\build\src.tgz -UseBasicParsing
tar -xzf C:\build\src.tgz -C C:\build
if (-not (Test-Path C:\build\packages\device-agent\package.json)) { throw 'source did not extract' }
Write-Output '__STEP_OK__'
"

say "Building + signing (Azure Trusted Signing, profile $AZURE_CODE_SIGNING_PROFILE)"
# NOTE: ErrorActionPreference must NOT be 'Stop' around the native bun calls.
# bun writes ordinary progress ("Resolving dependencies") to stderr, and with
# 'Stop' PowerShell turns any native stderr write into a terminating
# NativeCommandError — which aborted a build that was working fine. Gate on
# $LASTEXITCODE instead, which is what actually reports failure.
vmrun "build" "
\$ErrorActionPreference = 'Continue'
# Put the REAL bun first on PATH so electron-builder's child-process spawns
# resolve to the binary, not to any leftover npm shim.
\$env:Path = \"\$env:USERPROFILE\.bun\bin;C:\Program Files\nodejs;\" + \$env:Path
\$env:AZURE_TENANT_ID = '$AZURE_TENANT_ID'
\$env:AZURE_CLIENT_ID = '$AZURE_CLIENT_ID'
\$env:AZURE_CLIENT_SECRET = '$AZURE_CLIENT_SECRET'
\$env:AZURE_CODE_SIGNING_PROFILE = '$AZURE_CODE_SIGNING_PROFILE'
\$env:CSC_IDENTITY_AUTO_DISCOVERY = 'false'
\$bun = \"\$env:USERPROFILE\.bun\bin\bun.exe\"

# device-agent's postinstall runs 'electron-builder install-app-deps' DURING
# bun install. electron-builder resolves the package manager from npm_execpath,
# which bun sets to bun.exe, and then spawns 'node <that>' - so node tries to
# parse the PE binary as JavaScript and dies on the MZ header. The hook already
# has an opt-out for CI; use it here for the same reason (we run the real
# electron-builder ourselves further down, after clearing npm_execpath).
\$env:CI = 'true'

cd C:\build
& \$bun install 2>&1 | Out-String | Select-Object -Last 1 | Write-Output
if (\$LASTEXITCODE -ne 0) { Write-Output \"bun install exit \$LASTEXITCODE\"; exit 1 }
Remove-Item Env:CI -ErrorAction SilentlyContinue

# Compile first. package:win only packages; on a machine with a stale dist/ it
# silently ships old code (this is exactly how 0.0.5 and 0.0.6 were published
# from a 1 May bundle). Here dist/ does not exist at all, which is what exposed it.
cd C:\build\packages\device-agent
& \$bun run build 2>&1 | Out-String | Select-Object -Last 3 | Write-Output
if (\$LASTEXITCODE -ne 0) { Write-Output \"build exit \$LASTEXITCODE\"; exit 1 }
\$bundle = 'C:\build\packages\device-agent\dist\main\index.js'
if (-not (Test-Path \$bundle)) { Write-Output 'no dist/main/index.js after build'; exit 1 }
\$txt = Get-Content \$bundle -Raw
if (\$txt -notmatch 'collectBrowserExtensions') { Write-Output 'bundle lacks collectBrowserExtensions'; exit 1 }
if (\$txt -notmatch 'collectWindowsInstalledApps') { Write-Output 'bundle lacks collectWindowsInstalledApps'; exit 1 }
if (\$txt -notmatch 'browser_extension') { Write-Output 'bundle lacks browser_extension'; exit 1 }
Write-Output 'bundle carries the current source'

# electron-builder must not re-invoke the package manager: it reads npm_execpath
# and runs 'node <that>', which becomes 'node bun.exe' and dies parsing the PE
# header. Clearing it makes it fall back to npm, which then chokes on bun's
# 'workspace:*' protocol — so skip that step entirely with npmRebuild=false.
Remove-Item Env:npm_execpath -ErrorAction SilentlyContinue
Remove-Item Env:NPM_CLI_JS -ErrorAction SilentlyContinue
node C:\build\node_modules\electron-builder\out\cli\cli.js --win --config electron-builder.config.js --config.npmRebuild=false 2>&1 | Out-String | Select-Object -Last 12 | Write-Output
if (\$LASTEXITCODE -ne 0) { Write-Output \"electron-builder exit \$LASTEXITCODE\"; exit 1 }

# electron-builder can still be flushing the installer when the node call
# returns: a check straight after it reported 'no exe' while signtool had
# already signed that exact path seconds earlier. Wait for the file to appear
# AND stop growing before believing it is done.
\$target = 'C:\build\packages\device-agent\release\$EXE'
\$stable = \$false
for (\$i = 0; \$i -lt 60; \$i++) {
  if (Test-Path \$target) {
    \$a = (Get-Item \$target).Length
    Start-Sleep -Seconds 2
    \$b = (Get-Item \$target).Length
    if (\$a -eq \$b -and \$a -gt 0) { \$stable = \$true; break }
  } else { Start-Sleep -Seconds 2 }
}
if (-not \$stable) {
  Write-Output 'no exe produced; release contains:'
  Get-ChildItem C:\build\packages\device-agent\release -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name
  exit 1
}
Write-Output \"exe: \$((Get-Item \$target).Length) bytes\"
Write-Output '__STEP_OK__'
"

say "Verifying the signature ON the VM (before we trust the artefact)"
vmrun "signature" "
\$ErrorActionPreference = 'Stop'
\$sig = Get-AuthenticodeSignature 'C:\build\packages\device-agent\release\$EXE'
Write-Output \"Status: \$(\$sig.Status)\"
Write-Output \"Signer: \$(\$sig.SignerCertificate.Subject)\"
if (\$sig.Status -ne 'Valid') { throw \"signature is \$(\$sig.Status), not Valid\" }
Write-Output '__STEP_OK__'
"

# ── Bring the artefact back ───────────────────────────────────────────────────
say "Uploading artefact back to storage"
az storage container create --account-name "$SA" --account-key "$KEY" -n out --only-show-errors -o none || die "out container failed"
WSAS=$(az storage container generate-sas --account-name "$SA" --account-key "$KEY" -n out \
  --permissions cw --expiry "$EXPIRY" -o tsv) || die "write SAS failed"
vmrun "upload" "
\$ErrorActionPreference = 'Stop'
Invoke-WebRequest -Method Put -Uri 'https://$SA.blob.core.windows.net/out/$EXE?$WSAS' \`
  -Headers @{'x-ms-blob-type'='BlockBlob'} -InFile 'C:\build\packages\device-agent\release\$EXE' -UseBasicParsing | Out-Null
Write-Output '__STEP_OK__'
"

rm -rf release-win; mkdir -p release-win
az storage blob download --account-name "$SA" --account-key "$KEY" -c out -n "$EXE" \
  -f "release-win/$EXE" --only-show-errors -o none || die "could not download the exe"
[[ -s "release-win/$EXE" ]] || die "downloaded exe is empty"
echo "  release-win/$EXE  ($(du -h "release-win/$EXE" | cut -f1))"

if [[ "${1:-}" != "--publish" ]]; then
  say "Built and signed. Not publishing (pass --publish to upload)."
  echo "Storage $SA still exists — run --teardown when done."
  exit 0
fi

say "Publishing"
scp "release-win/$EXE" "$HOST:$DEST/" || die "scp failed"
code=$(curl -s -o /dev/null -w '%{http_code}' -I "$BASE_URL/$EXE")
[[ "$code" == "200" ]] || die "$EXE returns HTTP $code"
served=$(curl -sI "$BASE_URL/$EXE" | awk '/[Cc]ontent-[Ll]ength/{gsub(/[^0-9]/,"",$2); print $2}')
local_size=$(stat -f%z "release-win/$EXE")
[[ "$served" == "$local_size" ]] || die "served $served bytes, built $local_size"
echo "  $EXE  200  $served bytes"

say "$VERSION Windows published and verified"
echo "Run --teardown to remove the VM and storage."
