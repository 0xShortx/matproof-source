import { homedir } from 'node:os';
import { join } from 'node:path';
import { readdir, readFile, stat } from 'node:fs/promises';
import { log } from '../main/logger';
import type { InstalledApp } from '../shared/types';

/**
 * Browser-extension inventory (Chromium family: Chrome, Edge, Brave). Catches
 * browser-based shadow AI (Grammarly, ChatGPT/Claude sidebars, Copilot exts)
 * that native-app inventory can't see. Reads each profile's `Extensions/<id>/
 * <version>/manifest.json` straight off disk — no browser API, no network.
 *
 * Names are resolved from the manifest, including the `__MSG_x__` i18n form
 * via `_locales/<default_locale>/messages.json`. Firefox is a fast-follow.
 *
 * Entries are tagged kind='browser_extension' with the store id + browser.
 */

interface ChromiumBrowser {
  browser: string;
  /** Base dir that contains the profile dirs (Default, Profile 1, …). */
  userDataDir: string;
}

function chromiumUserDataDirs(): ChromiumBrowser[] {
  const home = homedir();
  const p = process.platform;
  const mac = (vendor: string) => join(home, 'Library', 'Application Support', vendor);
  const win = (vendor: string) =>
    join(process.env.LOCALAPPDATA || join(home, 'AppData', 'Local'), vendor);
  const linux = (dir: string) => join(home, '.config', dir);

  if (p === 'darwin') {
    return [
      { browser: 'chrome', userDataDir: mac('Google/Chrome') },
      { browser: 'edge', userDataDir: mac('Microsoft Edge') },
      { browser: 'brave', userDataDir: mac('BraveSoftware/Brave-Browser') },
    ];
  }
  if (p === 'win32') {
    return [
      { browser: 'chrome', userDataDir: win('Google\\Chrome\\User Data') },
      { browser: 'edge', userDataDir: win('Microsoft\\Edge\\User Data') },
      { browser: 'brave', userDataDir: win('BraveSoftware\\Brave-Browser\\User Data') },
    ];
  }
  if (p === 'linux') {
    return [
      { browser: 'chrome', userDataDir: linux('google-chrome') },
      { browser: 'brave', userDataDir: linux('BraveSoftware/Brave-Browser') },
    ];
  }
  return [];
}

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

/** Resolve a manifest `name` that may be the `__MSG_key__` i18n placeholder. */
export async function resolveManifestName(
  versionDir: string,
  rawName: string,
  defaultLocale: string | undefined,
): Promise<string | null> {
  const msgMatch = /^__MSG_(.+)__$/.exec(rawName.trim());
  if (!msgMatch) return rawName.trim() || null;
  if (!defaultLocale) return null;
  try {
    const messagesPath = join(versionDir, '_locales', defaultLocale, 'messages.json');
    const messages = JSON.parse(await readFile(messagesPath, 'utf8')) as Record<
      string,
      { message?: string }
    >;
    // messages.json keys are case-insensitive per the extension i18n spec.
    const key = Object.keys(messages).find(
      (k) => k.toLowerCase() === msgMatch[1].toLowerCase(),
    );
    const resolved = key ? messages[key]?.message?.trim() : undefined;
    return resolved || null;
  } catch {
    return null;
  }
}

async function readProfileExtensions(
  browser: string,
  extensionsDir: string,
): Promise<InstalledApp[]> {
  const out: InstalledApp[] = [];
  let extIds: string[];
  try {
    extIds = await readdir(extensionsDir);
  } catch {
    return out;
  }

  for (const extensionId of extIds) {
    if (extensionId.startsWith('.') || extensionId === 'Temp') continue;
    const extDir = join(extensionsDir, extensionId);
    let versionDirs: string[];
    try {
      versionDirs = await readdir(extDir);
    } catch {
      continue;
    }
    // Use the lexically-latest version dir present (a good-enough proxy for
    // the installed version without parsing semver).
    const versionDir = versionDirs.filter((v) => !v.startsWith('.')).sort().pop();
    if (!versionDir) continue;
    const fullVersionDir = join(extDir, versionDir);

    try {
      const manifest = JSON.parse(
        await readFile(join(fullVersionDir, 'manifest.json'), 'utf8'),
      ) as { name?: string; version?: string; default_locale?: string };
      if (!manifest.name || !manifest.version) continue;
      const name = await resolveManifestName(
        fullVersionDir,
        manifest.name,
        manifest.default_locale,
      );
      if (!name) continue;
      out.push({
        name,
        version: manifest.version,
        kind: 'browser_extension',
        extensionId,
        browser,
      });
    } catch {
      continue;
    }
  }
  return out;
}

export async function collectBrowserExtensions(): Promise<InstalledApp[]> {
  const start = Date.now();
  const results: InstalledApp[] = [];
  const seen = new Set<string>();

  for (const { browser, userDataDir } of chromiumUserDataDirs()) {
    if (!(await exists(userDataDir))) continue;
    let profileDirs: string[];
    try {
      profileDirs = await readdir(userDataDir);
    } catch {
      continue;
    }
    for (const profile of profileDirs) {
      // Chromium profile dirs are "Default" or "Profile N"; skip the rest.
      if (profile !== 'Default' && !profile.startsWith('Profile ')) continue;
      const extensionsDir = join(userDataDir, profile, 'Extensions');
      if (!(await exists(extensionsDir))) continue;
      for (const ext of await readProfileExtensions(browser, extensionsDir)) {
        // Dedupe the same extension across profiles of the same browser.
        const key = `${browser}::${ext.extensionId}::${ext.version}`;
        if (seen.has(key)) continue;
        seen.add(key);
        results.push(ext);
      }
    }
  }

  log(
    `Browser-extension inventory: ${results.length} extensions (${Date.now() - start}ms)`,
  );
  return results;
}
