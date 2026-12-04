import { log } from '../main/logger';
import type { InstalledApp } from '../shared/types';
import { collectMacOSInstalledApps } from './macos';
import { collectWindowsInstalledApps } from './windows';
import { collectBrowserExtensions } from './browser-extensions';
import { collectSafariExtensions } from './safari-extensions';

/** Native installed apps for the running platform (null if unsupported). */
async function collectNativeApps(): Promise<InstalledApp[] | null> {
  const platform = process.platform;
  if (platform === 'darwin') {
    return collectMacOSInstalledApps();
  }
  if (platform === 'win32') {
    return collectWindowsInstalledApps();
  }
  log(`Native installed-apps inventory not yet implemented for ${platform}`, 'WARN');
  return null;
}

/**
 * Runs a collector, logging (not swallowing) failure. A collector that throws
 * must not look the same as a machine that genuinely has nothing to report —
 * that is how the Chromium collector could have been broken for weeks on an
 * all-Safari machine without anyone noticing.
 */
async function tryCollect(
  label: string,
  fn: () => Promise<InstalledApp[]>,
): Promise<InstalledApp[]> {
  try {
    return await fn();
  } catch (err) {
    log(`${label} inventory failed: ${err}`, 'WARN');
    return [];
  }
}

/**
 * Collects the full inventory: native apps (macOS + Windows) + browser
 * extensions (Chromium family cross-platform, Safari on macOS). Returns null
 * only when nothing could be collected (unsupported platform + no extensions
 * found). Browser extensions are tagged kind='browser_extension'; the server
 * stores them only for orgs entitled to Shadow-AI Discovery.
 */
export async function collectInstalledApps(): Promise<InstalledApp[] | null> {
  const [native, chromium, safari] = await Promise.all([
    collectNativeApps(),
    tryCollect('Chromium extension', collectBrowserExtensions),
    tryCollect('Safari extension', collectSafariExtensions),
  ]);

  const extensions = [...chromium, ...safari];
  if (native === null && extensions.length === 0) return null;
  return [...(native ?? []), ...extensions];
}
