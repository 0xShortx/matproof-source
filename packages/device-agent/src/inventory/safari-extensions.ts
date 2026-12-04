import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { basename } from 'node:path';
import { log } from '../main/logger';
import type { InstalledApp } from '../shared/types';

/**
 * Safari extension inventory (macOS only).
 *
 * Safari's model has nothing in common with Chromium's. There is no
 * `Extensions/<id>/manifest.json` on disk to read: a Safari extension ships
 * inside a host .app bundle as an `.appex`, and the system registers it with
 * pluginkit. So we ask pluginkit rather than walk a profile directory.
 *
 * This matters for reach, not completeness: Safari is preinstalled on every
 * Mac, so an all-Apple org running only Safari is invisible to the Chromium
 * collector — browser-based shadow AI there would never be discovered.
 *
 * Entries are tagged kind='browser_extension' with browser='safari', matching
 * what the Chromium collector emits, so the server-side catalog matcher and the
 * Shadow-AI entitlement gate treat both identically.
 */

const execFileAsync = promisify(execFile);

/**
 * pluginkit SDK identifiers for Safari extensions.
 * - web-extension: the modern WebExtensions-based kind (what AI assistants ship)
 * - extension: the legacy Safari App Extension kind
 * Both are surfaced; the distinction doesn't change the obligation to inventory them.
 */
const SAFARI_EXTENSION_SDKS = [
  'com.apple.Safari.web-extension',
  'com.apple.Safari.extension',
];

export interface SafariExtensionRecord {
  bundleId: string;
  name: string;
  version?: string;
  parentBundle?: string;
}

/**
 * Parse `pluginkit -mAvvv` output.
 *
 * The format is one record per plugin: a header line carrying the bundle id and
 * an optional parenthesised version, followed by indented `Key = Value` lines.
 *
 *     +    com.example.MyApp.Extension(1.2)
 *                     Path = /Applications/MyApp.app/Contents/PlugIns/Ext.appex
 *                     UUID = ...
 *                Timestamp = ...
 *                      SDK = com.apple.Safari.web-extension
 *            Parent Bundle = /Applications/MyApp.app
 *
 * Split out and unit-tested because pluginkit cannot be run in CI, and because
 * a Mac without any Safari extension is indistinguishable from a parser that
 * silently matches nothing.
 */
export function parsePluginkitOutput(stdout: string): SafariExtensionRecord[] {
  const out: SafariExtensionRecord[] = [];

  // Field lines are TAB-indented; header lines are not. The leading flag
  // (+/-/?/!) is OPTIONAL — verified against real output, where system plugins
  // carry a flag ("+    com.apple.MailShareExtension(16.0)") but a third-party
  // Safari extension does not ("     com.grammarly.safari.extension.web(9.99)").
  // Requiring the flag is why an earlier version found nothing on a machine
  // that did have an extension installed.
  const headerRe = /^[+\-?!]?[ ]+(\S+?)(?:\(([^()]*|\(null\))\))?[ ]*$/;

  let current: SafariExtensionRecord | null = null;
  let currentSdk: string | undefined;
  let parentName: string | undefined;

  const flush = () => {
    if (current && currentSdk && SAFARI_EXTENSION_SDKS.includes(currentSdk)) {
      // Prefer the host app's name: the catalog matches on names, and
      // "Grammarly for Safari" tokenises to include "grammarly" whereas
      // "com.grammarly.safari.extension.web" does not.
      const fromPath = current.parentBundle
        ? basename(current.parentBundle).replace(/\.app$/i, '')
        : undefined;
      current.name = parentName || fromPath || current.bundleId;
      out.push(current);
    }
    current = null;
    currentSdk = undefined;
    parentName = undefined;
  };

  for (const line of stdout.split('\n')) {
    if (line.startsWith('\t')) {
      // Field line — only meaningful while inside a record.
      if (!current) continue;
      const kv = /^\t\s*([A-Za-z ]+?)\s*=\s*(.*?)\s*$/.exec(line);
      if (!kv) continue;
      const [, key, value] = kv;
      if (key === 'SDK') currentSdk = value;
      else if (key === 'Parent Bundle') current.parentBundle = value;
      else if (key === 'Parent Name') parentName = value;
      continue;
    }

    const header = headerRe.exec(line);
    if (!header) continue;
    flush();
    // pluginkit prints "(null)" for plugins with no version — that is absence,
    // not a version string.
    const version = header[2] && header[2] !== '(null)' ? header[2] : undefined;
    current = { bundleId: header[1], name: header[1], version };
  }
  flush();

  return out;
}

export async function collectSafariExtensions(): Promise<InstalledApp[]> {
  if (process.platform !== 'darwin') return [];

  let stdout: string;
  try {
    // -m: list, -A: all scopes, -vvv: include the SDK + Parent Bundle keys we filter on.
    ({ stdout } = await execFileAsync('pluginkit', ['-mAvvv'], {
      timeout: 20_000,
      maxBuffer: 8 * 1024 * 1024,
    }));
  } catch (err) {
    // Do not fall back to an empty list silently — an all-Apple org would then
    // look exactly like an org with no Safari extensions.
    log(`Safari extension inventory failed: ${err}`, 'WARN');
    return [];
  }

  const records = parsePluginkitOutput(stdout);
  log(`Safari extension inventory: ${records.length} extension(s)`);

  // macos.ts / windows.ts drop entries with no version, because their purpose is
  // CVE matching and a version-less row is useless there. Extensions are
  // collected for shadow-AI discovery, where the fact that Grammarly is
  // installed is the signal — dropping it because pluginkit reported no version
  // would lose the finding to a cosmetic gap.
  return records.map((r) => ({
    name: r.name,
    version: r.version ?? '',
    path: r.parentBundle,
    kind: 'browser_extension' as const,
    extensionId: r.bundleId,
    browser: 'safari',
  }));
}
