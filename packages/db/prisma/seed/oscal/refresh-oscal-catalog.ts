/**
 * Re-pull the vendored BSI OSCAL catalogs from the Stand-der-Technik-Bibliothek.
 *
 *   bun packages/db/prisma/seed/oscal/refresh-oscal-catalog.ts            # report only
 *   bun packages/db/prisma/seed/oscal/refresh-oscal-catalog.ts --write    # update vendor/
 *   bun packages/db/prisma/seed/oscal/refresh-oscal-catalog.ts --ref <sha>
 *
 * Why a script and not a fetch at seed time (D3): the BSI repository has no
 * releases, no tags and no changelog, BSI labels it a Beta and warns that
 * content URLs may still change, and the catalogs move — 12 commits in 2026,
 * with 94 of the 95 methodology control ids renumbered in a single day on
 * 2026-06-30. A live fetch would have silently moved customers' gap numbers
 * three times since May. Vendoring makes every BSI change a reviewable diff.
 *
 * `--write` is deliberately not the default: this changes what customers see.
 * The intended flow is report → read the summary → `--write` → re-run
 * `transform-gspp.ts` → read *that* diff → run the tests, which assert the
 * catalog's measured shape and will fail on a change worth knowing about.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { flattenControls, parseCatalogJson, type OscalCatalogBody } from '@matproof/oscal';

const VENDOR_DIR = join(dirname(fileURLToPath(import.meta.url)), 'vendor');

const REPO = 'BSI-Bund/Stand-der-Technik-Bibliothek';

/** Vendored file → its path inside the BSI repository. */
const SOURCES: Record<string, string> = {
  'Grundschutz++-catalog.json': 'Anwenderkataloge/Grundschutz++/Grundschutz++-catalog.json',
  'Lieferkettensicherheit-catalog.json':
    'Anwenderkataloge/Lieferkettensicherheit/Lieferkettensicherheit-catalog.json',
};

const args = process.argv.slice(2);
const write = args.includes('--write');
const refIndex = args.indexOf('--ref');
const ref = refIndex >= 0 ? args[refIndex + 1] : 'main';

if (refIndex >= 0 && !ref) {
  console.error('--ref needs a value (a commit sha or branch name)');
  process.exit(1);
}

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

async function fetchText(path: string): Promise<string> {
  const url = `https://raw.githubusercontent.com/${REPO}/${ref}/${path
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url} → HTTP ${response.status}. BSI warns repository URLs may change.`);
  }
  return response.text();
}

/** Head commit of `ref`, so a refresh records what it actually pulled. */
async function resolveCommit(): Promise<{ sha: string; date: string } | null> {
  try {
    const response = await fetch(`https://api.github.com/repos/${REPO}/commits/${ref}`, {
      headers: { accept: 'application/vnd.github+json' },
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { sha: string; commit: { committer: { date: string } } };
    return { sha: body.sha, date: body.commit.committer.date };
  } catch {
    // Rate limiting or no network. Not fatal — the file content is what matters.
    return null;
  }
}

/** Control ids, so a renumbering is reported as such rather than as "the file changed". */
function controlIds(catalog: OscalCatalogBody): Set<string> {
  return new Set(flattenControls(catalog).map((entry) => entry.control.id));
}

async function main(): Promise<void> {
  const commit = await resolveCommit();
  console.log(`Refreshing from ${REPO}@${ref}`);
  if (commit) console.log(`  head ${commit.sha} (${commit.date})`);
  else console.log('  (could not resolve the commit — GitHub API unavailable or rate-limited)');

  let changed = 0;

  for (const [filename, repoPath] of Object.entries(SOURCES)) {
    const localPath = join(VENDOR_DIR, filename);
    const local = readFileSync(localPath, 'utf8');
    const remote = await fetchText(repoPath);

    console.log(`\n${filename}`);
    if (sha256(local) === sha256(remote)) {
      console.log('  unchanged');
      continue;
    }
    changed += 1;

    const before = parseCatalogJson(local, `${filename} (vendored)`);
    const after = parseCatalogJson(remote, `${filename} (${ref})`);
    const beforeIds = controlIds(before);
    const afterIds = controlIds(after);
    const removed = [...beforeIds].filter((id) => !afterIds.has(id));
    const added = [...afterIds].filter((id) => !beforeIds.has(id));

    console.log(`  last-modified ${before.metadata['last-modified']} → ${after.metadata['last-modified']}`);
    console.log(`  controls ${beforeIds.size} → ${afterIds.size}`);
    console.log(`  ids removed ${removed.length}, added ${added.length}`);
    if (removed.length) console.log(`    removed: ${removed.slice(0, 15).join(', ')}${removed.length > 15 ? ', …' : ''}`);
    if (added.length) console.log(`    added:   ${added.slice(0, 15).join(', ')}${added.length > 15 ? ', …' : ''}`);

    // Removed ids are what breaks the crosswalks: the 22 dangling ISO targets
    // are ids that were valid in May and deleted on 2026-06-30. Most of them
    // were renumbered rather than retired, so this is a review queue, not a loss.
    if (removed.length > 0) {
      console.log('  ⚠ removed ids will dangle in any crosswalk that targets them — review before --write');
    }

    if (write) {
      writeFileSync(localPath, remote, 'utf8');
      console.log('  written');
    }
  }

  console.log('');
  if (changed === 0) {
    console.log('Nothing to do — the vendored snapshot matches upstream.');
    return;
  }
  if (!write) {
    console.log(`${changed} file(s) differ. Re-run with --write to update vendor/.`);
    return;
  }
  console.log(
    `${changed} file(s) updated. Next: update vendor/ATTRIBUTION.md${
      commit ? ` (commit ${commit.sha.slice(0, 10)})` : ''
    }, re-run transform-gspp.ts, then the @matproof/oscal tests.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
