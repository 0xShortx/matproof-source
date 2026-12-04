/**
 * One-shot script that wires the 28 newly-added EU AI Act requirements to control templates
 * and adds task templates per the compliance-officer mappings in
 * `docs/eu-ai-act-gap-mappings-proposal.md`.
 *
 * Adds:
 *  - 1 new control template: frk_ct_euaia_importer_01 (AI System Importer Compliance)
 *  - 8 new task templates (frk_tt_euaia_*)
 *  - ~50 new control↔requirement relations
 *  - 8 new control↔task relations
 *
 * Idempotent: skips entries that already exist (by id for templates, by A+B pair for relations).
 *
 * Usage: bun packages/db/scripts/wire-euaia-gaps.ts
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../../..');
const PRIMITIVES = path.join(ROOT, 'packages/db/prisma/seed/primitives');
const RELATIONS = path.join(ROOT, 'packages/db/prisma/seed/relations');

const CONTROLS_PATH = path.join(PRIMITIVES, 'FrameworkEditorControlTemplate.json');
const TASKS_PATH = path.join(PRIMITIVES, 'FrameworkEditorTaskTemplate.json');
const CT_REQ_PATH = path.join(
  RELATIONS,
  '_FrameworkEditorControlTemplateToFrameworkEditorRequirement.json',
);
const CT_TT_PATH = path.join(
  RELATIONS,
  '_FrameworkEditorControlTemplateToFrameworkEditorTaskTemplate.json',
);

const TS = '2026-04-27 12:00:00.000';

// New control template (only one needed: Importer Compliance)
const NEW_CONTROL = {
  id: 'frk_ct_euaia_importer_01',
  name: 'AI System Importer Compliance',
  description:
    'Importer obligations under EU AI Act Article 23: verify that the provider has carried out the appropriate conformity assessment, drawn up technical documentation, and affixed CE marking before placing high-risk AI systems on the EU market. Maintain importer identification on the system, ensure storage and transport conditions do not jeopardize compliance, and cooperate with market surveillance authorities.',
  createdAt: TS,
  updatedAt: TS,
};

// New task templates (8)
const NEW_TASKS = [
  {
    id: 'frk_tt_euaia_gpai_notify_01',
    name: 'Notify EU AI Office upon GPAI systemic-risk classification',
    description:
      'When a GPAI model meets the systemic-risk threshold (10^25 cumulative training FLOPs per Annex XIII or Commission designation per Article 51(2)), notify the AI Office within two weeks. Maintain documentation of the trigger event, training compute estimate, and notification record. Reference: EU AI Act Article 52.',
    frequency: 'yearly',
    department: 'itsm',
    automationStatus: 'MANUAL',
    requiresEvidence: true,
    createdAt: TS,
    updatedAt: TS,
  },
  {
    id: 'frk_tt_euaia_gpai_codes_01',
    name: 'Adhere to or document alternative for GPAI Code of Practice',
    description:
      'For GPAI providers: adopt the AI Office Code of Practice as the demonstration mechanism for Article 53 and 55 obligations, OR document and justify alternative adequate means of compliance. Review annually as Codes are updated. Reference: EU AI Act Article 56.',
    frequency: 'yearly',
    department: 'itsm',
    automationStatus: 'MANUAL',
    requiresEvidence: true,
    createdAt: TS,
    updatedAt: TS,
  },
  {
    id: 'frk_tt_euaia_gpai_techdoc_01',
    name: 'Maintain Annex XI technical documentation for GPAI models',
    description:
      'For each GPAI model, maintain technical documentation per the Annex XI template: model architecture, training data summary, compute resources, evaluation results, and known limitations. Make available to the AI Office on request. Update at least quarterly or upon material model changes.',
    frequency: 'quarterly',
    department: 'itsm',
    automationStatus: 'MANUAL',
    requiresEvidence: true,
    createdAt: TS,
    updatedAt: TS,
  },
  {
    id: 'frk_tt_euaia_gpai_downstream_01',
    name: 'Provide Annex XII transparency information to downstream providers',
    description:
      'For each GPAI model integrated by downstream providers, publish or share the Annex XII information: intended use, interaction capabilities, performance metrics, known limitations, and integration guidance. Review annually and after any material model update.',
    frequency: 'yearly',
    department: 'itsm',
    automationStatus: 'MANUAL',
    requiresEvidence: true,
    createdAt: TS,
    updatedAt: TS,
  },
  {
    id: 'frk_tt_euaia_importer_verify_01',
    name: 'Verify EU declaration of conformity prior to import',
    description:
      'For each high-risk AI system imported into the EU, verify before placing on market that: (a) the provider has carried out the appropriate conformity assessment procedure; (b) technical documentation per Annex IV has been drawn up; (c) the CE marking is affixed; (d) the EU declaration of conformity is provided. Maintain records of these verifications. Reference: EU AI Act Article 23.',
    frequency: 'quarterly',
    department: 'itsm',
    automationStatus: 'MANUAL',
    requiresEvidence: true,
    createdAt: TS,
    updatedAt: TS,
  },
  {
    id: 'frk_tt_euaia_distributor_ce_01',
    name: 'Verify CE marking of distributed AI systems',
    description:
      'Before making a high-risk AI system available on the Union market, verify the CE marking is affixed and the EU declaration of conformity has been drawn up. Refrain from distributing if you have reason to believe the system does not conform. Reference: EU AI Act Article 24.',
    frequency: 'quarterly',
    department: 'itsm',
    automationStatus: 'MANUAL',
    requiresEvidence: true,
    createdAt: TS,
    updatedAt: TS,
  },
  {
    id: 'frk_tt_euaia_deployer_inform_01',
    name: 'Inform persons subject to AI decisions',
    description:
      'When a high-risk AI system makes or substantially informs a decision affecting natural persons (e.g. credit, insurance, employment), inform those persons clearly that an AI system is involved. Where the decision is fully or substantially automated under GDPR Article 22, ensure the right to human intervention is meaningfully available. Reference: EU AI Act Articles 26(9) and 26(10).',
    frequency: 'quarterly',
    department: 'gov',
    automationStatus: 'MANUAL',
    requiresEvidence: true,
    createdAt: TS,
    updatedAt: TS,
  },
  {
    id: 'frk_tt_euaia_timeline_01',
    name: 'Track EU AI Act phased applicability dates',
    description:
      'Track the phased applicability dates of the EU AI Act and confirm readiness for each: 2025-08-02 (GPAI obligations), 2026-08-02 (high-risk AI obligations), 2027-08-02 (full applicability incl. existing high-risk systems). Maintain a compliance timeline showing scope, gap status, and remediation plan per date. Reference: EU AI Act Articles 111 and 113.',
    frequency: 'yearly',
    department: 'gov',
    automationStatus: 'MANUAL',
    requiresEvidence: true,
    createdAt: TS,
    updatedAt: TS,
  },
];

// Compliance-officer mappings: requirement → controls
const REQ_TO_CONTROLS: Record<string, string[]> = {
  // GPAI cluster
  frk_rq_euaia_ch5_art51_1_05: ['frk_ct_euaia_gpai_01', 'frk_ct_euaia_classify_01'],
  frk_rq_euaia_ch5_art51_2_06: ['frk_ct_euaia_gpai_01', 'frk_ct_euaia_classify_01'],
  frk_rq_euaia_ch5_art52_1_07: ['frk_ct_euaia_gpai_01', 'frk_ct_euaia_incident_01', 'frk_ct_euaia_qms_01'],
  frk_rq_euaia_ch5_art56_1_08: ['frk_ct_euaia_gpai_01', 'frk_ct_euaia_qms_01'],
  frk_rq_euaia_annex_xi_06: ['frk_ct_euaia_gpai_01', 'frk_ct_euaia_techdoc_01'],
  frk_rq_euaia_annex_xii_07: ['frk_ct_euaia_gpai_01', 'frk_ct_euaia_transp_01'],
  frk_rq_euaia_annex_xiii_08: ['frk_ct_euaia_gpai_01', 'frk_ct_euaia_classify_01'],

  // Importer (Art. 23) — anchored on new importer_01 control
  frk_rq_euaia_ch3_art23_1_08: ['frk_ct_euaia_importer_01', 'frk_ct_euaia_conform_01'],
  frk_rq_euaia_ch3_art23_2_09: ['frk_ct_euaia_importer_01', 'frk_ct_euaia_techdoc_01'],
  frk_rq_euaia_ch3_art23_3_10: ['frk_ct_euaia_importer_01', 'frk_ct_euaia_qms_01'],
  frk_rq_euaia_ch3_art23_4_11: ['frk_ct_euaia_importer_01', 'frk_ct_euaia_transp_01'],

  // Distributor (Art. 24) — folded into conform_01 + qms_01
  frk_rq_euaia_ch3_art24_1_12: ['frk_ct_euaia_conform_01'],
  frk_rq_euaia_ch3_art24_2_13: ['frk_ct_euaia_conform_01', 'frk_ct_euaia_qms_01'],

  // Value chain & deployer
  frk_rq_euaia_ch3_art25_1_14: ['frk_ct_euaia_deployer_01', 'frk_ct_euaia_qms_01'],
  frk_rq_euaia_ch3_art26_10_15: ['frk_ct_euaia_deployer_01', 'frk_ct_euaia_human_01', 'frk_ct_euaia_transp_01'],

  // Standards & Conformity (Art. 40-44)
  frk_rq_euaia_ch3_art40_1_16: ['frk_ct_euaia_conform_01'],
  frk_rq_euaia_ch3_art41_1_17: ['frk_ct_euaia_conform_01'],
  frk_rq_euaia_ch3_art42_1_18: ['frk_ct_euaia_conform_01'],
  frk_rq_euaia_ch3_art44_1_19: ['frk_ct_euaia_conform_01', 'frk_ct_euaia_qms_01'],

  // Final Provisions (Art. 111, 113)
  frk_rq_euaia_ch12_art111_1_06: ['frk_ct_euaia_classify_01'],
  frk_rq_euaia_ch12_art113_1_07: ['frk_ct_euaia_classify_01'],

  // Governance (Art. 63, 68) — notification path
  frk_rq_euaia_ch7_art63_1_01: ['frk_ct_euaia_incident_01'],
  frk_rq_euaia_ch7_art68_1_02: ['frk_ct_euaia_incident_01'],

  // Innovation, Codes, Penalties — risk management
  frk_rq_euaia_ch6_art57_1_01: ['frk_ct_euaia_rms_01'],
  frk_rq_euaia_ch6_art62_1_02: ['frk_ct_euaia_rms_01'],
  frk_rq_euaia_ch10_art95_1_01: ['frk_ct_euaia_rms_01'],
  frk_rq_euaia_ch11_art99_3_01: ['frk_ct_euaia_rms_01'],

  // Annex I
  frk_rq_euaia_annex_i_09: ['frk_ct_euaia_classify_01'],
};

// Task → Control linkages
const TASK_TO_CONTROLS: Record<string, string[]> = {
  frk_tt_euaia_gpai_notify_01: ['frk_ct_euaia_gpai_01', 'frk_ct_euaia_incident_01'],
  frk_tt_euaia_gpai_codes_01: ['frk_ct_euaia_gpai_01'],
  frk_tt_euaia_gpai_techdoc_01: ['frk_ct_euaia_techdoc_01', 'frk_ct_euaia_gpai_01'],
  frk_tt_euaia_gpai_downstream_01: ['frk_ct_euaia_transp_01', 'frk_ct_euaia_gpai_01'],
  frk_tt_euaia_importer_verify_01: ['frk_ct_euaia_importer_01'],
  frk_tt_euaia_distributor_ce_01: ['frk_ct_euaia_conform_01'],
  frk_tt_euaia_deployer_inform_01: ['frk_ct_euaia_deployer_01', 'frk_ct_euaia_human_01'],
  frk_tt_euaia_timeline_01: ['frk_ct_euaia_classify_01'],
};

async function loadJson<T>(p: string): Promise<T> {
  return JSON.parse(await fs.readFile(p, 'utf-8'));
}

async function saveJson(p: string, data: unknown) {
  await fs.writeFile(p, JSON.stringify(data, null, 2) + '\n', 'utf-8');
}

async function main() {
  // 1. Add new control template (idempotent on id)
  const controls: Array<{ id: string }> = await loadJson(CONTROLS_PATH);
  const controlIds = new Set(controls.map((c) => c.id));
  if (!controlIds.has(NEW_CONTROL.id)) {
    controls.push(NEW_CONTROL);
    console.log(`Added control: ${NEW_CONTROL.id}`);
  } else {
    console.log(`Control ${NEW_CONTROL.id} already exists; skipping`);
  }
  await saveJson(CONTROLS_PATH, controls);

  // 2. Add new task templates
  const tasks: Array<{ id: string }> = await loadJson(TASKS_PATH);
  const taskIds = new Set(tasks.map((t) => t.id));
  let tasksAdded = 0;
  for (const t of NEW_TASKS) {
    if (!taskIds.has(t.id)) {
      tasks.push(t);
      tasksAdded += 1;
    }
  }
  await saveJson(TASKS_PATH, tasks);
  console.log(`Added ${tasksAdded}/${NEW_TASKS.length} task templates`);

  // 3. Add control↔requirement relations
  const ctReqRels: Array<{ A: string; B: string }> = await loadJson(CT_REQ_PATH);
  const ctReqExisting = new Set(ctReqRels.map((r) => `${r.A}|${r.B}`));
  let ctReqAdded = 0;
  for (const [reqId, ctIds] of Object.entries(REQ_TO_CONTROLS)) {
    for (const ctId of ctIds) {
      const key = `${ctId}|${reqId}`;
      if (!ctReqExisting.has(key)) {
        ctReqRels.push({ A: ctId, B: reqId });
        ctReqExisting.add(key);
        ctReqAdded += 1;
      }
    }
  }
  await saveJson(CT_REQ_PATH, ctReqRels);
  console.log(`Added ${ctReqAdded} control↔requirement relations`);

  // 4. Add control↔task relations
  const ctTtRels: Array<{ A: string; B: string }> = await loadJson(CT_TT_PATH);
  const ctTtExisting = new Set(ctTtRels.map((r) => `${r.A}|${r.B}`));
  let ctTtAdded = 0;
  for (const [taskId, ctIds] of Object.entries(TASK_TO_CONTROLS)) {
    for (const ctId of ctIds) {
      const key = `${ctId}|${taskId}`;
      if (!ctTtExisting.has(key)) {
        ctTtRels.push({ A: ctId, B: taskId });
        ctTtExisting.add(key);
        ctTtAdded += 1;
      }
    }
  }
  await saveJson(CT_TT_PATH, ctTtRels);
  console.log(`Added ${ctTtAdded} control↔task relations`);

  console.log('\nDone. Run `bun prisma/seed/seed.ts` (in packages/db) to apply to DB.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
