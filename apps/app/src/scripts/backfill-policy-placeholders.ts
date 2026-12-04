/**
 * Resolves template markers left inside policies that were already generated.
 *
 * Measured in production on 2026-08-27, before the fix landed:
 *
 *   total  any_marker  conditional_left  literal_company
 *    1286         521               194              512
 *
 * Those 521 documents were written by a pipeline that asked the model to do the
 * substitution. `process-policy-template.ts` now does it in code, but only for
 * policies generated from that point on. This repairs the ones already stored.
 *
 * It re-runs the *same* deterministic substitution over the stored content. It
 * does not call a model and it does not regenerate: the prose is the customer's,
 * only the unresolved markers change.
 *
 *   bun apps/app/src/scripts/backfill-policy-placeholders.ts            # dry run
 *   bun apps/app/src/scripts/backfill-policy-placeholders.ts --apply
 *   bun apps/app/src/scripts/backfill-policy-placeholders.ts --org org_123
 *
 * Dry run by default. Nothing is written without `--apply`.
 */

import { db } from '@db/server';
import {
  buildFlags,
  buildVariables,
  hasUnresolvedMarkers,
  processContentArray,
} from '../trigger/tasks/onboarding/process-policy-template';

interface OrgContext {
  vars: Record<string, string>;
  flags: Record<string, boolean>;
}

const apply = process.argv.includes('--apply');
const orgFilterIndex = process.argv.indexOf('--org');
const orgFilter = orgFilterIndex > -1 ? process.argv[orgFilterIndex + 1] : undefined;

/** Rebuilds the substitution inputs exactly as the live pipeline builds them. */
async function loadOrgContext(organizationId: string): Promise<OrgContext | null> {
  const [organization, contexts, instances] = await Promise.all([
    db.organization.findUnique({
      where: { id: organizationId },
      select: { id: true, name: true },
    }),
    db.context.findMany({
      where: { organizationId },
      select: { question: true, answer: true },
    }),
    db.frameworkInstance.findMany({
      where: { organizationId },
      select: { framework: { select: { name: true } } },
    }),
  ]);

  if (!organization) return null;

  const contextHub = contexts.map((c) => `${c.question}\n${c.answer}`).join('\n');
  return {
    vars: buildVariables({ companyName: organization.name ?? 'Company', contextHub }),
    flags: buildFlags(instances.map((i) => ({ name: i.framework?.name ?? '' }))),
  };
}

async function main(): Promise<void> {
  const policies = await db.policy.findMany({
    where: {
      deletedAt: null,
      ...(orgFilter ? { organizationId: orgFilter } : {}),
    },
    select: { id: true, name: true, status: true, organizationId: true, content: true },
  });

  const affected = policies.filter((p) => JSON.stringify(p.content ?? null).includes('{{'));

  console.log(
    `${affected.length} of ${policies.length} policies carry markers. ` +
      `${apply ? 'APPLYING' : 'dry run, nothing will be written'}.`,
  );

  const contexts = new Map<string, OrgContext | null>();
  let repaired = 0;
  let partial = 0;
  let skipped = 0;

  for (const policy of affected) {
    if (!contexts.has(policy.organizationId)) {
      contexts.set(policy.organizationId, await loadOrgContext(policy.organizationId));
    }
    const context = contexts.get(policy.organizationId);
    if (!context) {
      console.warn(`  skip ${policy.id}: organization ${policy.organizationId} not found`);
      skipped++;
      continue;
    }

    // `Policy.content` is a `Json[]` column, and production holds TWO shapes.
    //
    //   flat   content = [node, node, …]      the common case
    //   nested content = [[node, node, …]]    one element wrapping the array
    //
    // The nested shape is why the first dry run repaired 462 of 521 and left 59
    // "partial": the walker found no text nodes at all, because every node was
    // one level deeper than it looked. Write back in whichever shape the row
    // arrived in; this script fixes markers, it does not normalise storage.
    const raw = policy.content as unknown as unknown[] | null;
    if (!Array.isArray(raw)) {
      console.warn(`  skip ${policy.id}: content is not an array`);
      skipped++;
      continue;
    }

    const nested = raw.length === 1 && Array.isArray(raw[0]);
    const nodes = (nested ? raw[0] : raw) as Record<string, unknown>[];

    const substituted = processContentArray(nodes, context.vars, context.flags);

    if (hasUnresolvedMarkers(substituted)) {
      // A marker shape the parser does not know. Leave the row alone and name
      // it, rather than writing a half-repaired document.
      console.warn(`  PARTIAL ${policy.id} (${policy.status}) — ${policy.name}`);
      partial++;
      continue;
    }

    repaired++;
    if (apply) {
      await db.policy.update({
        where: { id: policy.id },
        data: { content: (nested ? [substituted] : substituted) as never },
      });
    }
  }

  console.log('');
  console.log(`  fully resolved : ${repaired}${apply ? ' (written)' : ' (would write)'}`);
  console.log(`  partial, left alone: ${partial}`);
  console.log(`  skipped        : ${skipped}`);

  if (!apply && repaired > 0) {
    console.log('\nRe-run with --apply to write these.');
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
