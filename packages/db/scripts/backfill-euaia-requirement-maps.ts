/**
 * Backfill RequirementMap rows for existing org FrameworkInstance(s)
 * of the EU AI Act framework, after `append-euaia-gaps.ts` and `wire-euaia-gaps.ts`
 * have added 28 new requirements + their control template relations.
 *
 * Without this, the new requirements only appear in the framework-editor admin
 * UI; they don't show up on per-org framework instances because matproof's v6
 * codebase has no automatic re-sync between template changes and org instances
 * (that's what framework-versioning would have given us — see plan).
 *
 * What this script does:
 *  1. Find every FrameworkInstance with frameworkId = 'frk_euaia_2024_1689'
 *  2. For each, find all Controls already on that org (by controlTemplateId)
 *  3. For each (newRequirement × Control where the control is linked to the req
 *     via _FrameworkEditorControlTemplateToFrameworkEditorRequirement), create
 *     a RequirementMap row if one doesn't already exist
 *
 * Idempotent: uses `skipDuplicates: true` and the existing
 * @@unique([controlId, frameworkInstanceId, requirementId]) constraint.
 *
 * Usage:
 *   bun packages/db/scripts/backfill-euaia-requirement-maps.ts            # dry run
 *   bun packages/db/scripts/backfill-euaia-requirement-maps.ts --apply    # actually write
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const EUAIA_FRAMEWORK_ID = 'frk_euaia_2024_1689';

// IDs of the 28 newly-added requirements (matches output of append-euaia-gaps.ts).
const NEW_REQUIREMENT_IDS = [
  'frk_rq_euaia_ch5_art51_1_05',
  'frk_rq_euaia_ch5_art51_2_06',
  'frk_rq_euaia_ch5_art52_1_07',
  'frk_rq_euaia_ch5_art56_1_08',
  'frk_rq_euaia_annex_xi_06',
  'frk_rq_euaia_annex_xii_07',
  'frk_rq_euaia_annex_xiii_08',
  'frk_rq_euaia_ch3_art23_1_08',
  'frk_rq_euaia_ch3_art23_2_09',
  'frk_rq_euaia_ch3_art23_3_10',
  'frk_rq_euaia_ch3_art23_4_11',
  'frk_rq_euaia_ch3_art24_1_12',
  'frk_rq_euaia_ch3_art24_2_13',
  'frk_rq_euaia_ch3_art25_1_14',
  'frk_rq_euaia_ch3_art26_10_15',
  'frk_rq_euaia_ch3_art40_1_16',
  'frk_rq_euaia_ch3_art41_1_17',
  'frk_rq_euaia_ch3_art42_1_18',
  'frk_rq_euaia_ch3_art44_1_19',
  'frk_rq_euaia_ch12_art111_1_06',
  'frk_rq_euaia_ch12_art113_1_07',
  'frk_rq_euaia_ch7_art63_1_01',
  'frk_rq_euaia_ch7_art68_1_02',
  'frk_rq_euaia_ch6_art57_1_01',
  'frk_rq_euaia_ch6_art62_1_02',
  'frk_rq_euaia_ch10_art95_1_01',
  'frk_rq_euaia_ch11_art99_3_01',
  'frk_rq_euaia_annex_i_09',
];

async function main() {
  const apply = process.argv.includes('--apply');

  console.log(
    `Mode: ${apply ? 'APPLY' : 'DRY RUN'} (use --apply to actually write RequirementMap rows)`,
  );

  // 1. Existing FrameworkInstances for EU AI Act
  const instances = await (prisma as any).frameworkInstance.findMany({
    where: { frameworkId: EUAIA_FRAMEWORK_ID, deletedAt: null },
    select: { id: true, organizationId: true },
  });
  console.log(`Found ${instances.length} EU AI Act FrameworkInstance(s)`);

  if (instances.length === 0) {
    console.log('No instances to backfill. Exiting.');
    return;
  }

  // 2. Pull control template → requirement template mappings for the new requirements,
  //    using the implicit many-to-many table that Prisma creates for the
  //    FrameworkEditorRequirement.controlTemplates relation.
  //    Since we don't have direct access to the join table via Prisma, query through
  //    the requirement → controlTemplates relation.
  const newReqsWithControls = await (prisma as any).frameworkEditorRequirement.findMany({
    where: { id: { in: NEW_REQUIREMENT_IDS } },
    select: {
      id: true,
      controlTemplates: { select: { id: true } },
    },
  });
  console.log(
    `Resolved ${newReqsWithControls.length}/${NEW_REQUIREMENT_IDS.length} new requirements with their control templates`,
  );

  // Map: controlTemplateId → list of new requirementIds linked to it
  const controlTemplateToRequirements = new Map<string, string[]>();
  for (const req of newReqsWithControls) {
    for (const ct of req.controlTemplates) {
      if (!controlTemplateToRequirements.has(ct.id)) {
        controlTemplateToRequirements.set(ct.id, []);
      }
      controlTemplateToRequirements.get(ct.id)!.push(req.id);
    }
  }
  console.log(
    `${controlTemplateToRequirements.size} control templates will provide RequirementMap rows`,
  );

  // 3. For each FrameworkInstance, find org's Controls whose controlTemplateId is in our map,
  //    and prepare RequirementMap rows.
  let totalToCreate = 0;
  let totalSkipped = 0;
  const allRows: Array<{ controlId: string; requirementId: string; frameworkInstanceId: string }> =
    [];

  for (const inst of instances) {
    const controlTemplateIds = Array.from(controlTemplateToRequirements.keys());
    const orgControls = await (prisma as any).control.findMany({
      where: {
        organizationId: inst.organizationId,
        controlTemplateId: { in: controlTemplateIds },
      },
      select: { id: true, controlTemplateId: true },
    });

    for (const ctrl of orgControls) {
      if (!ctrl.controlTemplateId) continue;
      const reqIds = controlTemplateToRequirements.get(ctrl.controlTemplateId) ?? [];
      for (const reqId of reqIds) {
        // Check whether RequirementMap row already exists (idempotent)
        const existing = await (prisma as any).requirementMap.findFirst({
          where: {
            controlId: ctrl.id,
            requirementId: reqId,
            frameworkInstanceId: inst.id,
          },
          select: { id: true },
        });
        if (existing) {
          totalSkipped += 1;
          continue;
        }
        allRows.push({
          controlId: ctrl.id,
          requirementId: reqId,
          frameworkInstanceId: inst.id,
        });
        totalToCreate += 1;
      }
    }
  }

  console.log(
    `\nWould create ${totalToCreate} new RequirementMap rows (${totalSkipped} already existed)`,
  );

  if (totalToCreate === 0) {
    console.log('Nothing to do.');
    return;
  }

  if (!apply) {
    console.log(`First 10 rows that would be created:`);
    for (const r of allRows.slice(0, 10)) {
      console.log(
        `  control=${r.controlId} requirement=${r.requirementId} instance=${r.frameworkInstanceId}`,
      );
    }
    console.log(`\nRe-run with --apply to write to DB.`);
    return;
  }

  // 4. Write in chunks to avoid hitting DB query limits
  const CHUNK = 500;
  let written = 0;
  for (let i = 0; i < allRows.length; i += CHUNK) {
    const chunk = allRows.slice(i, i + CHUNK);
    const result = await (prisma as any).requirementMap.createMany({
      data: chunk,
      skipDuplicates: true,
    });
    written += result.count;
    console.log(
      `  Wrote ${result.count}/${chunk.length} rows in chunk ${i / CHUNK + 1} (cumulative: ${written})`,
    );
  }
  console.log(`\nDone. Wrote ${written} RequirementMap rows.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
