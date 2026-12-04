import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { log } from '../main/logger';
import type { InstalledApp } from '../shared/types';

const execFileAsync = promisify(execFile);

interface SystemProfilerApp {
  _name?: string;
  version?: string;
  path?: string;
  has64BitIntelCode?: string;
  obtained_from?: string;
  signed_by?: string[];
  info?: string;
  lastModified?: string;
}

interface SystemProfilerOutput {
  SPApplicationsDataType?: SystemProfilerApp[];
}

/**
 * Collects the installed-apps inventory on macOS via `system_profiler
 * SPApplicationsDataType -json`. The full report includes hundreds of
 * Apple system helpers under /System and /Library; we filter to apps
 * users actually installed (under /Applications, /Applications/Utilities,
 * or ~/Applications).
 *
 * Bundle ID extraction: system_profiler doesn't include CFBundleIdentifier
 * directly in its JSON output. We derive it from the path's containing
 * .app's Info.plist via a follow-up `mdls` call only for apps in the
 * curated CPE map (cheap, since we'd otherwise spawn ~80 mdls processes
 * per inventory). For v1 we report just (name, version, path) and let the
 * server-side CPE matcher key on display name; bundleId stays undefined.
 *
 * Cost: ~15–45s on a typical machine. Caller throttles via
 * INVENTORY_INTERVAL_MS (6h).
 */
export async function collectMacOSInstalledApps(): Promise<InstalledApp[]> {
  try {
    const start = Date.now();
    const { stdout } = await execFileAsync(
      '/usr/sbin/system_profiler',
      ['SPApplicationsDataType', '-json'],
      { maxBuffer: 50 * 1024 * 1024, timeout: 90_000 },
    );
    const elapsed = Date.now() - start;

    const parsed = JSON.parse(stdout) as SystemProfilerOutput;
    const raw = parsed.SPApplicationsDataType ?? [];

    const apps: InstalledApp[] = [];
    for (const entry of raw) {
      const name = entry._name;
      const path = entry.path;
      const version = entry.version;
      if (!name || !path || !version) continue;
      if (!isUserInstalled(path)) continue;

      apps.push({
        name,
        version: String(version),
        path,
      });
    }

    log(
      `Inventory collected: ${apps.length} user-installed apps (filtered from ${raw.length}, ${elapsed}ms)`,
    );
    return apps;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    log(`Failed to collect installed-apps inventory: ${errorMessage}`, 'ERROR');
    return [];
  }
}

function isUserInstalled(path: string): boolean {
  if (path.startsWith('/Applications/')) return true;
  if (path.startsWith('/Users/') && path.includes('/Applications/')) return true;
  return false;
}
