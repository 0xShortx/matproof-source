import { existsSync } from 'fs';
import { join } from 'path';
import { isoConfigCandidatePaths, loadISOConfig } from './transform-iso-config';

describe('ISO config loading', () => {
  it('first candidate for the built API is the copied asset next to dist code', () => {
    // Prod layout 21.11.2026: the seed JSON was missing here -> ENOENT.
    const paths = isoConfigCandidatePaths(
      '/app/apps/api/dist/apps/api/src/soa/utils',
      '/app',
    );
    expect(paths[0]).toBe(
      '/app/apps/api/dist/apps/api/src/soa/seedJson/ISO/config.json',
    );
    expect(paths).toContain('/app/apps/api/src/soa/seedJson/ISO/config.json');
  });

  it('nest-cli.json copies the seed JSON into the dist layout', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const cli = require('../../../nest-cli.json');
    const assets = cli.compilerOptions?.assets ?? [];
    expect(assets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          include: 'soa/seedJson/**/*.json',
          outDir: 'dist/apps/api/src',
        }),
      ]),
    );
  });

  it('loads the ISO seed from source', async () => {
    expect(existsSync(join(__dirname, '../seedJson/ISO/config.json'))).toBe(true);
    const config = await loadISOConfig();
    expect(config).toHaveProperty('questions');
    expect(Array.isArray((config as { questions: unknown[] }).questions)).toBe(true);
  });
});
