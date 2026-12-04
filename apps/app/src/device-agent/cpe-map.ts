/**
 * Curated map of installed-app display names → NVD CPE prefixes.
 *
 * Tier 3A v1 covers ~30 high-impact desktop apps. NVD has no reliable
 * "find CPEs by display name" endpoint (the CPE Dictionary search is too
 * fuzzy to use unattended), so this map is hand-maintained.
 *
 * Keys are normalised app names (lowercased, .app stripped, trailing
 * spaces trimmed). Values are CPE 2.3 prefixes:
 *   cpe:2.3:<part>:<vendor>:<product>
 * The matcher composes the full CPE by appending version + ":*:*:*:*:*:*:*".
 *
 * To add a new app:
 *   1. Find its CVE entries on https://nvd.nist.gov/vuln/search
 *   2. Note the vendor + product slug from the CPE column
 *   3. Add `'lowercase app name': 'cpe:2.3:a:vendor:product'`
 *
 * To find the canonical CPE: https://nvd.nist.gov/products/cpe/search
 */
export const APP_NAME_TO_CPE: Record<string, string> = {
  'google chrome': 'cpe:2.3:a:google:chrome',
  firefox: 'cpe:2.3:a:mozilla:firefox',
  safari: 'cpe:2.3:a:apple:safari',
  'microsoft edge': 'cpe:2.3:a:microsoft:edge_chromium',
  slack: 'cpe:2.3:a:slack:slack',
  'zoom.us': 'cpe:2.3:a:zoom:zoom',
  zoom: 'cpe:2.3:a:zoom:zoom',
  'microsoft teams': 'cpe:2.3:a:microsoft:teams',
  'microsoft teams (work or school)': 'cpe:2.3:a:microsoft:teams',
  'microsoft word': 'cpe:2.3:a:microsoft:365_apps',
  'microsoft excel': 'cpe:2.3:a:microsoft:365_apps',
  'microsoft powerpoint': 'cpe:2.3:a:microsoft:365_apps',
  'microsoft outlook': 'cpe:2.3:a:microsoft:365_apps',
  'microsoft onenote': 'cpe:2.3:a:microsoft:365_apps',
  'microsoft onedrive': 'cpe:2.3:a:microsoft:onedrive',
  'adobe acrobat reader': 'cpe:2.3:a:adobe:acrobat_reader',
  'adobe acrobat': 'cpe:2.3:a:adobe:acrobat',
  'adobe photoshop 2024': 'cpe:2.3:a:adobe:photoshop',
  'adobe photoshop 2025': 'cpe:2.3:a:adobe:photoshop',
  '1password': 'cpe:2.3:a:1password:1password',
  '1password 7 - password manager': 'cpe:2.3:a:1password:1password',
  dropbox: 'cpe:2.3:a:dropbox:dropbox',
  notion: 'cpe:2.3:a:notion:notion',
  discord: 'cpe:2.3:a:discord:discord',
  vlc: 'cpe:2.3:a:videolan:vlc_media_player',
  'docker desktop': 'cpe:2.3:a:docker:desktop',
  'docker.app': 'cpe:2.3:a:docker:desktop',
  iterm: 'cpe:2.3:a:iterm2:iterm2',
  'visual studio code': 'cpe:2.3:a:microsoft:visual_studio_code',
  code: 'cpe:2.3:a:microsoft:visual_studio_code',
  'github desktop': 'cpe:2.3:a:github:github_desktop',
  postman: 'cpe:2.3:a:postman:postman',
  whatsapp: 'cpe:2.3:a:whatsapp:whatsapp',
  telegram: 'cpe:2.3:a:telegram:telegram_desktop',
  spotify: 'cpe:2.3:a:spotify:spotify',
  'brave browser': 'cpe:2.3:a:brave:browser',
  opera: 'cpe:2.3:a:opera:opera',
  'tor browser': 'cpe:2.3:a:torproject:tor_browser',
  libreoffice: 'cpe:2.3:a:libreoffice:libreoffice',
};

/**
 * Resolves an installed-app display name to a CPE prefix, or null if the
 * app isn't in the curated map. The full per-version CPE is composed by
 * the matcher (see toCpeName).
 */
export function lookupCpePrefix(name: string): string | null {
  const normalised = normaliseName(name);
  return APP_NAME_TO_CPE[normalised] ?? null;
}

/**
 * Composes the full CPE 2.3 name from a prefix + version. NVD's `cpeName`
 * query parameter requires all 11 components — pad missing ones with '*'.
 */
export function toCpeName(prefix: string, version: string): string {
  // prefix is "cpe:2.3:<part>:<vendor>:<product>" (5 components).
  // Add version + 6 asterisks for the remaining: update, edition, language,
  // sw_edition, target_sw, target_hw, other.
  const safeVersion = version.replace(/[^A-Za-z0-9._\-+~]/g, '_');
  return `${prefix}:${safeVersion}:*:*:*:*:*:*:*`;
}

function normaliseName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\.app$/, '')
    .trim();
}
