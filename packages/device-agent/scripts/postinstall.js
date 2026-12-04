#!/usr/bin/env node
// Skip `electron-builder install-app-deps` in CI unless we're actually
// building the desktop app. The web deploy (deploy.yml) only needs
// workspace JS, and the postinstall hit a TypeError in CI builds.
// device-agent-release.yml sets BUILD_DEVICE_AGENT=1 to opt back in.
const isCI = process.env.CI === 'true';
const optIn = process.env.BUILD_DEVICE_AGENT === '1';
if (isCI && !optIn) {
  console.log(
    '[device-agent] Skipping electron-builder install-app-deps (CI without BUILD_DEVICE_AGENT=1).',
  );
  process.exit(0);
}
const { spawnSync } = require('node:child_process');
const result = spawnSync('electron-builder', ['install-app-deps'], {
  stdio: 'inherit',
  shell: true,
});
process.exit(result.status ?? 0);
