/**
 * Generate the public integrations catalog.
 *
 * Writes integrations-catalog/ from the code manifests and the authored
 * definitions. The output is metadata only: what each integration proves, never
 * how it proves it.
 *
 * Run it after adding or changing an integration, and commit the result. The
 * catalog is the number we put in front of customers, so it belongs in a diff
 * that someone reviews rather than being generated at request time.
 *
 * Usage:
 *   bun run scripts/build-integrations-catalog.ts
 *   bun run scripts/build-integrations-catalog.ts --check   # CI: fail if stale
 */
import { mkdir, readdir, rm, writeFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  buildCatalog,
  getAllManifests,
  renderCatalogReadme,
} from '@matproof/integration-platform';
import { AUTHORED_DEFINITIONS } from '../packages/integration-platform/src/dynamic-definitions';

const OUT_DIR = resolve('integrations-catalog');
const ENTRY_DIR = resolve(OUT_DIR, 'integrations');

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

async function readIfPresent(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8');
  } catch {
    return null;
  }
}

async function main() {
  const checkOnly = process.argv.includes('--check');

  // getAllManifests returns whatever the registry holds. In this process no
  // dynamic manifests have been loaded, so it is exactly the code manifests.
  const catalog = buildCatalog([...getAllManifests()], [...AUTHORED_DEFINITIONS]);

  const files = new Map<string, string>();
  files.set(
    resolve(OUT_DIR, 'index.json'),
    `${JSON.stringify(catalog.index, null, 2)}\n`,
  );
  for (const entry of catalog.entries) {
    files.set(
      resolve(ENTRY_DIR, `${entry.slug}.json`),
      `${JSON.stringify(entry, null, 2)}\n`,
    );
  }

  if (checkOnly) {
    // The README carries a generated date, so compare everything else.
    const stale: string[] = [];
    for (const [path, content] of files) {
      const current = await readIfPresent(path);
      if (current !== content) stale.push(path.replace(`${process.cwd()}/`, ''));
    }

    const existing = await readdir(ENTRY_DIR).catch(() => [] as string[]);
    const expected = new Set(catalog.entries.map((e) => `${e.slug}.json`));
    for (const name of existing) {
      if (!expected.has(name)) stale.push(`integrations-catalog/integrations/${name} (removed)`);
    }

    if (stale.length > 0) {
      console.error('Catalog is out of date. Run: bun run scripts/build-integrations-catalog.ts');
      for (const path of stale.slice(0, 10)) console.error(`  ${path}`);
      if (stale.length > 10) console.error(`  ... and ${stale.length - 10} more`);
      process.exitCode = 1;
      return;
    }

    console.log(`Catalog is current: ${catalog.index.liveCount} live.`);
    return;
  }

  // Rebuild the entry directory so a deleted integration leaves no stale file.
  await rm(ENTRY_DIR, { recursive: true, force: true });
  await mkdir(ENTRY_DIR, { recursive: true });

  for (const [path, content] of files) {
    await writeFile(path, content);
  }
  await writeFile(resolve(OUT_DIR, 'README.md'), renderCatalogReadme(catalog, today()));

  const { liveCount, unverifiedCount, byCategory } = catalog.index;
  console.log(`\nWrote ${OUT_DIR.replace(`${process.cwd()}/`, '')}`);
  console.log(`  ${liveCount} live`);
  console.log(`  ${unverifiedCount} unverified (authored, never run against a real tenant)`);
  console.log(`  ${catalog.entries.length} files\n`);
  for (const category of Object.keys(byCategory).sort()) {
    console.log(`  ${category.padEnd(20)} ${byCategory[category]}`);
  }
  console.log('\nCommit the result. The live count is a customer-facing claim.');
}

main().catch((error) => {
  console.error('catalog build failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
