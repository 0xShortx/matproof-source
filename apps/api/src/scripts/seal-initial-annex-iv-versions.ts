/**
 * Backfill: seal a v1 snapshot for every existing Annex IV document.
 *
 * Before the AnnexIvDocumentVersion model, the technical file versioned in
 * place — so no document has a point-in-time record of what it said. This
 * script gives every existing document a baseline v1, so history starts clean
 * and the first real seal is a genuine diff rather than an implicit "everything
 * changed".
 *
 * Idempotent: documents that already have a sealed version are skipped, so a
 * re-run after a partial failure is safe. Archived documents are skipped —
 * they describe retired systems and sealing them would imply a currency they
 * do not have.
 *
 * Run with:
 *   bun apps/api/src/scripts/seal-initial-annex-iv-versions.ts [--dry-run]
 */

import { db } from '@matproof/db';
import {
  computeContentHash,
  emptySections,
  extractSections,
  type AnnexIvSectionKey,
} from '../annex-iv/version-sealer';

export interface BackfillResult {
  scanned: number;
  sealed: number;
  skippedExisting: number;
  skippedArchived: number;
}

export async function sealInitialAnnexIvVersions(
  opts: { dryRun?: boolean } = {},
): Promise<BackfillResult> {
  const documents = await db.annexIvDocument.findMany({
    include: { versions: { select: { id: true }, take: 1 } },
  });

  const result: BackfillResult = {
    scanned: documents.length,
    sealed: 0,
    skippedExisting: 0,
    skippedArchived: 0,
  };

  for (const doc of documents) {
    if (doc.versions.length > 0) {
      result.skippedExisting++;
      continue;
    }
    if (doc.status === 'archived') {
      result.skippedArchived++;
      continue;
    }

    const sections = extractSections(doc as Partial<Record<AnnexIvSectionKey, unknown>>);
    const contentHash = computeContentHash(sections, doc.aiBomJson ?? null);
    const gaps = emptySections(sections);

    if (opts.dryRun) {
      console.log(
        `[dry-run] would seal ${doc.id} (aiSystem ${doc.aiSystemId}) as v1 — ` +
          `${9 - gaps.length}/9 sections populated, hash ${contentHash.slice(0, 12)}…`,
      );
      result.sealed++;
      continue;
    }

    await db.annexIvDocumentVersion.create({
      data: {
        documentId: doc.id,
        organizationId: doc.organizationId,
        versionNumber: 1,
        reason: 'Initial seal on migration to versioned technical files',
        sections,
        aiBomJson: doc.aiBomJson ?? undefined,
        contentHash,
        // No acting member: this is a system migration, not a human decision.
        sealedById: null,
      },
    });

    console.log(
      `Sealed ${doc.id} (aiSystem ${doc.aiSystemId}) as v1 — ` +
        `${9 - gaps.length}/9 sections populated` +
        (gaps.length ? `, gaps: ${gaps.join(', ')}` : ''),
    );
    result.sealed++;
  }

  return result;
}

// Executed directly rather than imported by a test.
if (require.main === module) {
  const dryRun = process.argv.includes('--dry-run');
  sealInitialAnnexIvVersions({ dryRun })
    .then((r) => {
      console.log(
        `\n${dryRun ? '[dry-run] ' : ''}Done. scanned=${r.scanned} sealed=${r.sealed} ` +
          `skipped(existing)=${r.skippedExisting} skipped(archived)=${r.skippedArchived}`,
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error('Backfill failed:', err);
      process.exit(1);
    });
}
