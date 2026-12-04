import { describe, it, expect } from 'vitest';
import { parsePluginkitOutput } from './safari-extensions';

/**
 * Captured from real `pluginkit -mAvvv` output on macOS 26 with Grammarly for
 * Safari installed. Every quirk below was found by running against the real
 * thing, and each one broke an earlier hand-written fixture:
 *
 *  - System plugins carry a leading flag ("+"); the third-party Safari
 *    extension does NOT — it is space-indented only. A fixture written with
 *    "+" on every record passed 7 tests while the parser found nothing on a
 *    machine that did have an extension installed.
 *  - Records expose "Parent Name", which is the clean host-app name.
 *  - pluginkit prints "((null))" as the version for some plugins.
 */
const PLUGINKIT_OUTPUT = `
+    com.apple.MailShareExtension(16.0)
	            Path = /System/Applications/Mail.app/Contents/PlugIns/MailShareExtension.appex
	            UUID = 8107F2F5-93C0-5D42-AC68-DD331F09325A
	       Timestamp = 2026-06-16 13:06:09 +0000
	             SDK = com.apple.share-services
	   Parent Bundle = /System/Applications/Mail.app
     com.grammarly.safari.extension.web(9.99)
	            Path = /Applications/Grammarly for Safari.app/Contents/PlugIns/Grammarly for Safari Extension.appex
	            UUID = 62BA7B34-8426-4F8C-ACC2-DB45A93614D2
	       Timestamp = 2026-07-16 14:07:55 +0000
	             SDK = com.apple.Safari.web-extension
	   Parent Bundle = /Applications/Grammarly for Safari.app
	    Display Name = Grammarly for Safari Extension
	      Short Name = Grammarly for Safari Extension
	     Parent Name = Grammarly for Safari
	        Platform = macOS
-    com.example.legacy.safariext(2.0)
	            Path = /Applications/LegacyTool.app/Contents/PlugIns/Legacy.appex
	            UUID = 1A2B3C4D-0000-0000-0000-000000000002
	       Timestamp = 2026-05-02 09:00:00 +0000
	             SDK = com.apple.Safari.extension
	   Parent Bundle = /Applications/LegacyTool.app
     com.apple.GameCenter.Settings.DeviceExpertExtension((null))
	            Path = /System/Library/ExtensionKit/Extensions/DeviceExpert.appex
	            UUID = 1A2B3C4D-0000-0000-0000-000000000003
	             SDK = com.apple.Settings.extension.ui
	   Parent Bundle = /System/Library/PreferenceBundles/GameCenter.prefPane
+    com.apple.Safari.SafariQuickLookPreview(26.5)
	            Path = /System/Volumes/Preboot/Cryptexes/App/System/Applications/Safari.app/Contents/PlugIns/SafariQuickLookPreview.appex
	            UUID = 8107F2F5-93C0-5D42-AC68-DD331F09325B
	       Timestamp = 2026-06-16 13:06:09 +0000
	             SDK = com.apple.quicklook.preview
	   Parent Bundle = /System/Volumes/Preboot/Cryptexes/App/System/Applications/Safari.app
`;

describe('parsePluginkitOutput', () => {
  it('returns only Safari extension SDKs, not every registered plugin', () => {
    const recs = parsePluginkitOutput(PLUGINKIT_OUTPUT);
    expect(recs).toHaveLength(2);
    expect(recs.map((r) => r.bundleId)).toEqual([
      'com.grammarly.safari.extension.web',
      'com.example.legacy.safariext',
    ]);
  });

  it('finds a record whose header carries no leading flag', () => {
    // Regression, found against a real install: the Grammarly record is
    // space-indented with no +/-. Requiring the flag made the parser return
    // nothing on a machine that genuinely had a Safari extension — while 7
    // fixture tests stayed green, because the fixture invented the flag.
    const recs = parsePluginkitOutput(PLUGINKIT_OUTPUT);
    expect(recs.map((r) => r.bundleId)).toContain('com.grammarly.safari.extension.web');
  });

  it('does not let a "(null)" version corrupt the next record boundary', () => {
    // pluginkit prints "((null))" as the version for some plugins. A version
    // regex that fails on it drops that header line, so the field lines below
    // get attributed to the PREVIOUS record — silently merging two plugins.
    const recs = parsePluginkitOutput(PLUGINKIT_OUTPUT);
    const legacy = recs.find((r) => r.bundleId === 'com.example.legacy.safariext');
    expect(legacy?.parentBundle).toBe('/Applications/LegacyTool.app');
  });

  it('does not mistake a Safari-owned plugin for a Safari extension', () => {
    // SafariQuickLookPreview has "Safari" in its bundle id AND its parent bundle
    // is Safari.app — a substring match on "safari" would wrongly report it.
    const recs = parsePluginkitOutput(PLUGINKIT_OUTPUT);
    expect(recs.map((r) => r.bundleId)).not.toContain(
      'com.apple.Safari.SafariQuickLookPreview',
    );
  });

  it('covers both the modern web-extension and legacy app-extension kinds', () => {
    const recs = parsePluginkitOutput(PLUGINKIT_OUTPUT);
    expect(recs.map((r) => r.bundleId)).toContain('com.example.legacy.safariext');
  });

  it('names the extension after its host app, since the catalog matches on names', () => {
    const [grammarly] = parsePluginkitOutput(PLUGINKIT_OUTPUT);
    expect(grammarly.name).toBe("Grammarly for Safari");
    expect(grammarly.bundleId).toBe("com.grammarly.safari.extension.web");
  });

  it('reads the version out of the header parentheses', () => {
    const [grammarly] = parsePluginkitOutput(PLUGINKIT_OUTPUT);
    expect(grammarly.version).toBe("9.99");
  });

  it('includes disabled extensions (- flag), which are still installed', () => {
    const recs = parsePluginkitOutput(PLUGINKIT_OUTPUT);
    const legacy = recs.find((r) => r.bundleId === 'com.example.legacy.safariext');
    expect(legacy).toBeDefined();
    expect(legacy?.name).toBe('LegacyTool');
  });

  it('returns nothing for empty or no-match output rather than throwing', () => {
    expect(parsePluginkitOutput('')).toEqual([]);
    expect(parsePluginkitOutput('  (no matches)\n')).toEqual([]);
  });
});
