// Hosted on helio-prod's Caddy at agents.matproof.com/installers/.
// fleet.matproof.com (the old FleetDM host) is retired and no longer resolves.
// To rebuild + redeploy: bump AGENT_VERSION in packages/device-agent/package.json,
// run `./scripts/release.sh` from packages/device-agent/, then bump
// AGENT_VERSION here.
export const AGENT_DOWNLOAD_BASE_URL =
  process.env.AGENT_DOWNLOAD_BASE_URL || 'https://agents.matproof.com/installers';
export const AGENT_VERSION = '0.0.7';

// Download URLs for the signed Matproof Device Agent DMG/MSI.
// Filenames match electron-builder's artifactName output.
export const AGENT_DOWNLOAD_URLS = {
  macos: `${AGENT_DOWNLOAD_BASE_URL}/Matproof-Device-Agent-${AGENT_VERSION}-arm64.dmg`,
  'macos-intel': `${AGENT_DOWNLOAD_BASE_URL}/Matproof-Device-Agent-${AGENT_VERSION}-x64.dmg`,
  windows: `${AGENT_DOWNLOAD_BASE_URL}/Matproof-Device-Agent-${AGENT_VERSION}-setup.exe`,
} as const;

// Legacy filenames retained for backward compatibility with the wrapper-script
// download flow (PR #8). Kept @deprecated until the new flow is verified
// end-to-end.
export const MAC_APPLE_SILICON_FILENAME = `Matproof-Device-Agent-${AGENT_VERSION}-arm64.dmg`;
export const MAC_INTEL_FILENAME = `Matproof-Device-Agent-${AGENT_VERSION}-x64.dmg`;
export const WINDOWS_FILENAME = `Matproof-Device-Agent-${AGENT_VERSION}-setup.exe`;
