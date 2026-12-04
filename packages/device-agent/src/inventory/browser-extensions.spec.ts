import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolveManifestName } from './browser-extensions';

describe('resolveManifestName', () => {
  let dir: string;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'bext-'));
    const locales = join(dir, '_locales', 'en');
    await mkdir(locales, { recursive: true });
    await writeFile(
      join(locales, 'messages.json'),
      JSON.stringify({ appName: { message: 'Grammarly for Chrome' } }),
    );
  });

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('returns a plain name unchanged', async () => {
    expect(await resolveManifestName(dir, 'ChatGPT Sidebar', undefined)).toBe(
      'ChatGPT Sidebar',
    );
  });

  it('resolves a __MSG_appName__ placeholder from _locales (case-insensitive)', async () => {
    expect(await resolveManifestName(dir, '__MSG_appName__', 'en')).toBe(
      'Grammarly for Chrome',
    );
    expect(await resolveManifestName(dir, '__MSG_APPNAME__', 'en')).toBe(
      'Grammarly for Chrome',
    );
  });

  it('returns null for a placeholder with no default_locale', async () => {
    expect(await resolveManifestName(dir, '__MSG_appName__', undefined)).toBeNull();
  });

  it('returns null when the messages key is missing', async () => {
    expect(await resolveManifestName(dir, '__MSG_missing__', 'en')).toBeNull();
  });
});
