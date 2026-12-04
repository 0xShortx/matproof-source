// Use a space-free product name for Linux to avoid path issues
const isLinuxBuild =
  process.argv.includes('--linux') || process.env.BUILD_TARGET === 'linux';

/** @type {import('electron-builder').Configuration} */
module.exports = {
  appId: 'com.matproof.device-agent',
  productName: isLinuxBuild ? 'matproof-device-agent' : 'Matproof Device Agent',
  directories: {
    buildResources: 'assets',
    output: 'release',
  },
  asar: true,
  files: [
    'dist/main/**/*',
    'dist/preload/**/*',
    'dist/renderer/**/*',
    'assets/**/*',
    '!node_modules/**/{test,tests,__tests__,spec}/**',
    '!node_modules/**/*.{md,ts,map}',
    '!node_modules/**/{.github,.vscode}/**',
  ],
  electronLanguages: ['en-US'],
  extraResources: [
    {
      from: 'assets/',
      to: 'assets/',
      filter: ['**/*.png'],
    },
  ],
  icon: 'assets/icon.png',
  mac: {
    category: 'public.app-category.utilities',
    icon: 'assets/icon.icns',
    artifactName: 'Matproof-Device-Agent-${version}-${arch}.${ext}',
    target: [
      {
        target: 'dmg',
        arch: ['x64', 'arm64'],
      },
      {
        target: 'zip',
        arch: ['x64', 'arm64'],
      },
    ],
    hardenedRuntime: true,
    gatekeeperAssess: false,
    entitlements: 'assets/entitlements.mac.plist',
    entitlementsInherit: 'assets/entitlements.mac.plist',
    notarize: process.env.APPLE_TEAM_ID
      ? { teamId: process.env.APPLE_TEAM_ID }
      : false,
  },
  win: {
    target: [
      {
        target: 'nsis',
        arch: ['x64'],
      },
    ],
    // Azure Trusted Signing (account "DM-Matproof", North Europe). Signing
    // happens inline during `package:win` when a certificate profile is set;
    // auth uses the AZURE_TENANT_ID / AZURE_CLIENT_ID / AZURE_CLIENT_SECRET
    // env (Entra service principal with the "Trusted Signing Certificate
    // Profile Signer" role). With no profile set, the build is unsigned —
    // keeps local/dev packaging working.
    // Signed via scripts/win-sign.js, not electron-builder's built-in
    // azureSignOptions. The built-in path does not quote the file it passes to
    // Invoke-TrustedSigning, and our artefact is "Matproof Device Agent.exe" —
    // PowerShell splits it on the spaces and SignTool is handed three paths
    // that do not exist. See the comment in scripts/win-sign.js.
    ...(process.env.AZURE_CODE_SIGNING_PROFILE
      ? { sign: './scripts/win-sign.js' }
      : {}),
  },
  nsis: {
    oneClick: false,
    perMachine: true,
    allowToChangeInstallationDirectory: false,
    artifactName: 'Matproof-Device-Agent-${version}-setup.${ext}',
  },
  linux: {
    target: [
      {
        target: 'AppImage',
        arch: ['x64'],
      },
      {
        target: 'deb',
        arch: ['x64'],
      },
    ],
    category: 'Utility',
    artifactName: 'Matproof-Device-Agent-${version}-${arch}.${ext}',
    executableName: 'matproof-device-agent',
  },
  deb: {
    afterInstall: 'assets/linux/after-install.sh',
    packageName: 'matproof-device-agent',
    compression: 'xz',
  },
  publish: {
    provider: 'generic',
    // Builds fetch updates directly from helio-prod's Caddy at
    // agents.matproof.com. fleet.matproof.com is retired, so v0.0.3 agents
    // (whose publish.url was baked in to fleet.*) no longer receive
    // updates and must be reinstalled. The portal proxy at
    // /api/device-agent/updates/[filename] is also retained for
    // backwards-compat with the earliest pairings.
    url:
      process.env.AUTO_UPDATE_URL ||
      'https://agents.matproof.com/installers',
  },
};
