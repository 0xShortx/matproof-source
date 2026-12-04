/**
 * One-shot prod cleanup script for EU AI Act framework.
 *
 * Reconciles two parallel sets of EU AI Act content that ended up co-existing
 * on prod (April 10 admin-UI batch with auto-CUIDs, plus today's seed-driven
 * deterministic-ID batch):
 *
 *  Step A: For 5 prod-only requirements that have no deterministic seed
 *          counterpart, create deterministic-ID rows + connect them to
 *          existing-in-seed control templates, then delete the CUID rows.
 *  Step B: Delete 40 dup-CUID requirements whose deterministic counterparts
 *          (same identifier) already exist via today's seed.
 *  Step C: Delete 5 prod-only control templates that only ever attached to
 *          the dup-CUID requirements (verified empty after Step B).
 *
 * After this runs, prod's EU AI Act framework matches the seed JSON
 * canonically: same row count, same IDs, no duplicates.
 *
 * Usage:
 *   bun packages/db/scripts/backport-and-cleanup-euaia-prod.ts            # dry run
 *   bun packages/db/scripts/backport-and-cleanup-euaia-prod.ts --apply    # apply
 *
 * Idempotent: safe to re-run. Skips rows that no longer exist.
 */
import { PrismaClient, Prisma } from '@matproof/db';

const apply = process.argv.includes('--apply');

type Backport = {
  oldId: string;
  newId: string;
  identifier: string;
  name: string;
  description: string;
  module: string;
  severity: string;
  tags: string[];
  enforcementDate: string; // ISO
  controlIds: string[];     // seed-existing controls to attach
};

// Step A: 5 net-new requirements, mapped to deterministic seed IDs.
// Control choices: classify_01 / postmarket_01 / incident_01 — all in seed.
const BACKPORTS: Backport[] = [
  {
    oldId: 'frk_rq_69d8f0d1a1d1ceabf30ceffc',
    newId: 'frk_rq_euaia_ch3_art8_1_20',
    identifier: 'EUAIA-Art.8',
    name: '[Ch III] Article 8 - General Compliance for High-Risk AI Systems',
    description: 'High-risk AI systems shall comply with the requirements laid down in Section 2 of Chapter III. Providers must ensure their high-risk AI systems meet all applicable requirements covering risk management, data governance, transparency, human oversight, accuracy, robustness, and cybersecurity before placing them on the market.',
    module: 'Chapter III - High-Risk Classification',
    severity: 'medium',
    tags: ['High-Risk AI', 'Compliance'],
    enforcementDate: '2026-08-02T00:00:00.000Z',
    controlIds: ['frk_ct_euaia_classify_01', 'frk_ct_euaia_qms_01'],
  },
  {
    oldId: 'frk_rq_69d8f0d2c17697b39158ba99',
    newId: 'frk_rq_euaia_ch3_art6_4_21',
    identifier: 'EUAIA-Art.6(4)',
    name: '[Ch III] Article 6(4) - Provider Notification for Non-Material Impact Exception',
    description: "Where a provider considers that an AI system listed in Annex III does not pose a significant risk of harm, it shall document this assessment and notify the relevant national competent authority before placing the system on the market. The provider must demonstrate that the system's output is accessory and does not materially influence decision-making.",
    module: 'Chapter III - High-Risk Classification',
    severity: 'medium',
    tags: ['High-Risk AI', 'Notification'],
    enforcementDate: '2026-08-02T00:00:00.000Z',
    controlIds: ['frk_ct_euaia_classify_01', 'frk_ct_euaia_incident_01'],
  },
  {
    oldId: 'frk_rq_69d8f0d2d2e2291b0b603024',
    newId: 'frk_rq_euaia_ch9_art73_2_04',
    identifier: 'EUAIA-Art.73(2)',
    name: '[Ch IX] Article 73(2) - Initial Incident Report Content Requirements',
    description: 'Initial incident reports submitted to market surveillance authorities shall describe the serious incident, including its nature and circumstances, the AI system involved, the impact on affected persons, and the immediate corrective measures taken or planned. Reports must be made within prescribed timelines depending on incident severity.',
    module: 'Chapter IX - Post-Market',
    severity: 'medium',
    tags: ['Incident Reporting', 'Post-Market'],
    enforcementDate: '2026-08-02T00:00:00.000Z',
    controlIds: ['frk_ct_euaia_postmarket_01', 'frk_ct_euaia_incident_01'],
  },
  {
    oldId: 'frk_rq_69d8f0d323f49599d647c50f',
    newId: 'frk_rq_euaia_ch9_art73_3_05',
    identifier: 'EUAIA-Art.73(3)',
    name: '[Ch IX] Article 73(3) - Special Reporting for Death or Serious Harm',
    description: 'Where a serious incident involves the death of a person or serious harm to health, providers shall report immediately and not later than 2 days after becoming aware. The report must be made to the market surveillance authority of the Member State where the incident occurred and may trigger an emergency investigation.',
    module: 'Chapter IX - Post-Market',
    severity: 'high',
    tags: ['Incident Reporting', 'Serious Harm'],
    enforcementDate: '2026-08-02T00:00:00.000Z',
    controlIds: ['frk_ct_euaia_postmarket_01', 'frk_ct_euaia_incident_01'],
  },
  {
    oldId: 'frk_rq_69d8f0d369e6cf53552f858d',
    newId: 'frk_rq_euaia_ch11_art101_1_02',
    identifier: 'EUAIA-Art.101',
    name: '[Ch XI] Article 101 - Right to Lodge Complaint with Market Surveillance Authority',
    description: 'Any natural or legal person who has grounds to consider that there has been an infringement of the EU AI Act has the right to lodge a complaint with the relevant market surveillance authority. Authorities must establish accessible complaint mechanisms and provide complainants with information on the outcome of the complaint procedure.',
    module: 'Chapter XI - Penalties',
    severity: 'medium',
    tags: ['Complaints', 'Enforcement'],
    enforcementDate: '2026-08-02T00:00:00.000Z',
    controlIds: ['frk_ct_euaia_incident_01', 'frk_ct_euaia_literacy_01'],
  },
];

// Step B: 40 dup-CUID requirement IDs (deterministic counterparts already exist).
const DUP_REQ_CUID_IDS: string[] = [
  'frk_rq_69d8c5af3ab6f49fefd97f9b','frk_rq_69d8c5af9d0adec25327fb14','frk_rq_69d8c5afdb183ff4c88fe57f',
  'frk_rq_69d8c5b02f37634657255ea7','frk_rq_69d8c5b0de2dd132df2134cb','frk_rq_69d8c5b13497a99a1e14e6c5',
  'frk_rq_69d8c5b15fc8ce99d71265c3','frk_rq_69d8c5b2161f0982c0546a80','frk_rq_69d8c5b235215bd221ac0053',
  'frk_rq_69d8c5b298cbab21ccd770f9','frk_rq_69d8c5b35c8eb76dfbbff670','frk_rq_69d8c5b36bfb1b10978f8caf',
  'frk_rq_69d8c5b487137fca4da45a3d','frk_rq_69d8c5b4e3f2cfaa2852162e','frk_rq_69d8c5b51c04ae18551ed349',
  'frk_rq_69d8c5b5580cd77fe5af0f0a','frk_rq_69d8c5b5fb3ca1d5faa8c7d7','frk_rq_69d8c5b667afcba781a8fe60',
  'frk_rq_69d8c5b6f860b6fc55a1e83b','frk_rq_69d8c5b7211a0efcd315d42a','frk_rq_69d8c5b733f607c84df18669',
  'frk_rq_69d8c5b84bd3f62959711b26','frk_rq_69d8c5b8b8d68a1df5f9e34c','frk_rq_69d8c5b8dc8664865f5b511d',
  'frk_rq_69d8c5b91de8ecd7fee6a589','frk_rq_69d8c5b9d434b4964c631633','frk_rq_69d8c5ba25afc3321a25df54',
  'frk_rq_69d8c5bacd667e493cc2cf14','frk_rq_69d8c5bb59cda88677f7b24a','frk_rq_69d8c5bb69eb8940b6a6ad23',
  'frk_rq_69d8c5bb793ebb667c492c92','frk_rq_69d8c5bc63d516ce47c9189a','frk_rq_69d8c5bca64ff3634c62cdf1',
  'frk_rq_69d8c5bd148af7ccbb8d7f7f','frk_rq_69d8c5bda7a0553255779631','frk_rq_69d8c5bdf74bb0e2b87d251c',
  'frk_rq_69d8c5be615715a6dd771a10','frk_rq_69d8c5befbd2ec70fd8a9179','frk_rq_69d8c5bf4de0d8d434bc7e6d',
  'frk_rq_69d8c5bfffa5533d99f278bc',
];

// Step C: 5 prod-only control templates to delete.
const PROD_ONLY_CONTROL_IDS: string[] = [
  'frk_ct_euaia_gpai_sys_01',
  'frk_ct_euaia_supply_01',
  'frk_ct_euaia_deploy_ext_01',
  'frk_ct_euaia_regulatory_01',
  'frk_ct_euaia_standards_01',
];

const db: any = new PrismaClient();

async function main() {
  console.log(`Mode: ${apply ? 'APPLY' : 'DRY RUN'}`);
  console.log('');

  // ===== Step A: Backport 5 net-new =====
  console.log('=== Step A: Backport 5 net-new requirements to deterministic IDs ===');
  let stepA_creates = 0;
  let stepA_deletes = 0;
  for (const bp of BACKPORTS) {
    const oldRow = await db.frameworkEditorRequirement.findUnique({ where: { id: bp.oldId } });
    if (!oldRow) {
      console.log(`  ${bp.identifier}: oldId=${bp.oldId} not found, skipping`);
      continue;
    }
    const newRow = await db.frameworkEditorRequirement.findUnique({ where: { id: bp.newId } });
    if (newRow) {
      console.log(`  ${bp.identifier}: deterministic ${bp.newId} already exists, will only delete CUID`);
    } else {
      console.log(`  ${bp.identifier}: would create ${bp.newId} + connect to [${bp.controlIds.join(', ')}]`);
      stepA_creates++;
    }
    console.log(`     would delete CUID ${bp.oldId}`);
    stepA_deletes++;

    if (apply) {
      // Idempotent: upsert deterministic, attach controls, delete old.
      await db.frameworkEditorRequirement.upsert({
        where: { id: bp.newId },
        create: {
          id: bp.newId,
          frameworkId: 'frk_euaia_2024_1689',
          name: bp.name,
          description: bp.description,
          identifier: bp.identifier,
          module: bp.module,
          severity: bp.severity,
          tags: bp.tags,
          enforcementDate: new Date(bp.enforcementDate),
          controlTemplates: { connect: bp.controlIds.map((id) => ({ id })) },
        },
        update: {
          controlTemplates: { connect: bp.controlIds.map((id) => ({ id })) },
        },
      });
      await db.frameworkEditorRequirement.delete({ where: { id: bp.oldId } });
    }
  }
  console.log(`  Step A: ${stepA_creates} create + ${stepA_deletes} delete`);
  console.log('');

  // ===== Step B: Delete 40 dup-CUID requirements =====
  console.log('=== Step B: Delete 40 dup-CUID requirements ===');
  // Sanity: confirm none have RequirementMap rows
  const stillReferenced = await db.requirementMap.count({ where: { requirementId: { in: DUP_REQ_CUID_IDS } } });
  if (stillReferenced > 0) {
    console.log(`  ABORT: ${stillReferenced} RequirementMap rows still reference dup-CUID requirements; cannot delete safely`);
    process.exit(2);
  }
  const existingDups = await db.frameworkEditorRequirement.findMany({
    where: { id: { in: DUP_REQ_CUID_IDS } },
    select: { id: true, identifier: true },
  });
  console.log(`  Found ${existingDups.length}/${DUP_REQ_CUID_IDS.length} dup-CUID rows still present`);
  if (apply && existingDups.length > 0) {
    const result = await db.frameworkEditorRequirement.deleteMany({ where: { id: { in: DUP_REQ_CUID_IDS } } });
    console.log(`  Deleted ${result.count} dup-CUID requirements`);
  }
  console.log('');

  // ===== Step C: Delete 5 prod-only control templates =====
  console.log('=== Step C: Delete 5 prod-only control templates ===');
  // To-be-deleted requirement IDs (dup-CUIDs in Step B + net-new CUIDs in Step A).
  const willDeleteReqIds = new Set<string>([
    ...DUP_REQ_CUID_IDS,
    ...BACKPORTS.map((b) => b.oldId),
  ]);
  for (const ctId of PROD_ONLY_CONTROL_IDS) {
    const ct = await db.frameworkEditorControlTemplate.findUnique({
      where: { id: ctId },
      select: {
        id: true, name: true,
        requirements: { select: { id: true } },
        _count: { select: { controls: true, taskTemplates: true, policyTemplates: true } },
      },
    });
    if (!ct) {
      console.log(`  ${ctId}: not found, skipping`);
      continue;
    }
    const c = ct._count as any;
    // In dry-run, simulate post-A+B state: subtract requirements that A and B will delete.
    const reqsRemaining = apply
      ? ct.requirements.length
      : ct.requirements.filter((r: any) => !willDeleteReqIds.has(r.id)).length;
    // Tasks + policies are shared with other (seed) controls — disconnecting them is fine.
    // Only block deletion if the template will still have requirements pointing at it after
    // Step A+B run, OR there are per-org Control instances (live customer compliance data).
    const isSafe = reqsRemaining === 0 && c.controls === 0;
    console.log(`  ${ctId} (${ct.name}): reqs=${ct.requirements.length}${!apply && reqsRemaining < ct.requirements.length ? ` (${reqsRemaining} after Step A+B)` : ''}, controls=${c.controls}, tasks=${c.taskTemplates}, policies=${c.policyTemplates} → ${isSafe ? 'SAFE TO DELETE' : 'still referenced, SKIPPING'}`);
    if (apply && isSafe) {
      await db.frameworkEditorControlTemplate.delete({ where: { id: ctId } });
      console.log(`     deleted`);
    }
  }
  console.log('');

  // ===== Final state =====
  const finalCount = await db.frameworkEditorRequirement.count({ where: { frameworkId: 'frk_euaia_2024_1689' } });
  console.log(`Final EU AI Act requirement count: ${finalCount}`);
  await db.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
