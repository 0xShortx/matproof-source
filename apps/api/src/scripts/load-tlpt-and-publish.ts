/**
 * Targeted, idempotent TLPT rollout to prod (NOT the full seed):
 *  1) upsert ONLY the RTS 2025/1190 TLPT control templates + requirements + links
 *  2) publish DORA framework version 1.1.0 from the current editor state
 * Leaves all other DORA framework-editor data untouched. Run:
 *   cd apps/api && bun src/scripts/load-tlpt-and-publish.ts
 */
import { readFileSync } from 'node:fs';
import { db } from '@matproof/db';
import { buildManifestForFramework } from '../framework-editor-versions/framework-manifest-builder';

const FW = 'frk_dora_2022_2554';
const NEW_VERSION = '1.1.0';
const SEED = '/Users/malte/Development/matproof/packages/db/prisma/seed';

const reqs = JSON.parse(readFileSync(`${SEED}/primitives/FrameworkEditorRequirement.json`, 'utf8'));
const cts = JSON.parse(readFileSync(`${SEED}/primitives/FrameworkEditorControlTemplate.json`, 'utf8'));
const links = JSON.parse(readFileSync(`${SEED}/relations/_FrameworkEditorControlTemplateToFrameworkEditorRequirement.json`, 'utf8'));

const tlptReqs = reqs.filter((r: any) => r.id.startsWith('frk_rq_dora_tlpt_rts1190_'));
const tlptReqIds = new Set(tlptReqs.map((r: any) => r.id));
const tlptCts = cts.filter((c: any) => /^frk_ct_dora_tlpt_0[2-8]$/.test(c.id));
const tlptLinks = links.filter((l: any) => tlptReqIds.has(l.B)); // B = requirement id

const D = (s: string) => new Date(s.replace(' ', 'T') + 'Z');

async function main() {
  console.log(`TLPT to upsert: ${tlptCts.length} controls, ${tlptReqs.length} requirements, ${tlptLinks.length} links`);

  const before = await db.frameworkEditorRequirement.count({ where: { frameworkId: FW } });

  // 1) control templates
  for (const c of tlptCts) {
    await db.frameworkEditorControlTemplate.upsert({
      where: { id: c.id },
      create: { id: c.id, name: c.name, description: c.description, createdAt: D(c.createdAt), updatedAt: D(c.updatedAt) },
      update: { name: c.name, description: c.description },
    });
  }
  // 2) requirements
  for (const r of tlptReqs) {
    await db.frameworkEditorRequirement.upsert({
      where: { id: r.id },
      create: { id: r.id, frameworkId: r.frameworkId, name: r.name, description: r.description, identifier: r.identifier, createdAt: D(r.createdAt), updatedAt: D(r.updatedAt) },
      update: { name: r.name, description: r.description, identifier: r.identifier },
    });
  }
  // 3) links (control -> requirement), idempotent connect
  for (const l of tlptLinks) {
    await db.frameworkEditorControlTemplate.update({
      where: { id: l.A },
      data: { requirements: { connect: { id: l.B } } },
    });
  }

  const after = await db.frameworkEditorRequirement.count({ where: { frameworkId: FW } });
  const tlptNow = await db.frameworkEditorRequirement.count({ where: { frameworkId: FW, identifier: { startsWith: 'DORA-RTS-2025/1190' } } });
  console.log(`DORA editor reqs: ${before} -> ${after} (TLPT present: ${tlptNow}/31)`);

  // 4) publish version 1.1.0
  const existing = await db.frameworkVersion.findUnique({ where: { frameworkId_version: { frameworkId: FW, version: NEW_VERSION } } });
  if (existing) {
    console.log(`Version ${NEW_VERSION} already exists (${existing.id}) — skipping publish.`);
  } else {
    const manifest = await buildManifestForFramework(FW);
    const reqCount = Array.isArray((manifest as any).requirements) ? (manifest as any).requirements.length : '?';
    const v = await db.frameworkVersion.create({
      data: { frameworkId: FW, version: NEW_VERSION, releaseNotes: 'Add RTS (EU) 2025/1190 TLPT measures (31 requirements + 7 controls)', manifest: manifest as unknown as object, publishedById: null },
    });
    console.log(`Published ${NEW_VERSION} (${v.id}) — manifest requirements: ${reqCount}`);
  }
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
