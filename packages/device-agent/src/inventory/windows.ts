import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { log } from '../main/logger';
import type { InstalledApp } from '../shared/types';

const execFileAsync = promisify(execFile);

/**
 * Collects the installed-apps inventory on Windows by reading the three
 * uninstall registry hives via PowerShell:
 *   HKLM 64-bit, HKLM 32-bit (WOW6432Node), and HKCU (per-user installs).
 *
 * This is the Windows analogue of macos.ts. We report (name, version) and an
 * install path where available; Windows has no bundle id, so bundleId stays
 * undefined and the server-side CPE / AI-tools matchers key on display name.
 *
 * Entries without a DisplayName or DisplayVersion (patches, system components,
 * orphaned uninstall stubs) are dropped. The list is deduped by (name,version)
 * since the same product can appear in multiple hives.
 *
 * Cost: a single PowerShell invocation, typically <2s. Caller throttles via
 * INVENTORY_INTERVAL_MS (6h).
 */

const POWERSHELL_SCRIPT = [
  '$ErrorActionPreference = "SilentlyContinue";',
  '$paths = @(',
  '  "HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*",',
  '  "HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*",',
  '  "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*"',
  ');',
  'Get-ItemProperty $paths |',
  '  Where-Object { $_.DisplayName -and $_.DisplayVersion } |',
  '  Select-Object DisplayName, DisplayVersion, InstallLocation |',
  '  ConvertTo-Json -Compress',
].join(' ');

interface WindowsUninstallEntry {
  DisplayName?: string;
  DisplayVersion?: string;
  InstallLocation?: string;
}

/** Parse the PowerShell JSON. `ConvertTo-Json` emits a bare object (not an
 *  array) when there is exactly one result, and nothing when there are none —
 *  normalise both. Exported for unit testing without a Windows host. */
export function parseWindowsUninstallJson(stdout: string): InstalledApp[] {
  const trimmed = stdout.trim();
  if (!trimmed) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return [];
  }

  const entries: WindowsUninstallEntry[] = Array.isArray(parsed)
    ? (parsed as WindowsUninstallEntry[])
    : [parsed as WindowsUninstallEntry];

  const seen = new Set<string>();
  const apps: InstalledApp[] = [];
  for (const entry of entries) {
    const name = entry.DisplayName?.trim();
    const version = entry.DisplayVersion?.trim();
    if (!name || !version) continue;

    const key = `${name}@@${version}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const path = entry.InstallLocation?.trim();
    apps.push({
      name,
      version,
      ...(path ? { path } : {}),
    });
  }
  return apps;
}

export async function collectWindowsInstalledApps(): Promise<InstalledApp[]> {
  try {
    const start = Date.now();
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', POWERSHELL_SCRIPT],
      { maxBuffer: 50 * 1024 * 1024, timeout: 60_000, windowsHide: true },
    );
    const apps = parseWindowsUninstallJson(stdout);
    log(
      `Inventory collected: ${apps.length} installed apps (Windows registry, ${Date.now() - start}ms)`,
    );
    return apps;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    log(`Failed to collect Windows installed-apps inventory: ${errorMessage}`, 'ERROR');
    return [];
  }
}
