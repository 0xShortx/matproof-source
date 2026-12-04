/**
 * Grundschutz++-only seed runner: upserts the "BSI Grundschutz++" framework +
 * its 999 requirements + 139 control templates + the requirement↔control links,
 * and NOTHING else. Safe to run against prod — it only touches the
 * frk_gspp_bsi_2026 framework and its frk_rq_gspp_* / frk_ct_gspp_* rows
 * (idempotent upsert); it never overwrites the other platform frameworks the
 * way the full seed.ts does.
 *
 * Usage:
 *   DATABASE_URL="<target-db-url>" bun packages/db/prisma/seed/seed-gspp-only.ts
 *
 * The rows themselves are generated from the vendored BSI OSCAL catalog by
 * `oscal/transform-gspp.ts`. Run that first if the catalog snapshot changed.
 *
 * Runs the same Zod pre-processing (date coercion etc.) the full seeder uses.
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { stripSslMode } from './db-url';
import { frameworkEditorModelSchemas as M } from './frameworkEditorSchemas';
import fw from './primitives/FrameworkEditorFramework.json';
import rq from './primitives/FrameworkEditorRequirement.json';
import ct from './primitives/FrameworkEditorControlTemplate.json';
import rel from './relations/_FrameworkEditorControlTemplateToFrameworkEditorRequirement.json';

const FRAMEWORK_ID = 'frk_gspp_bsi_2026';
const REQUIREMENT_PREFIX = 'frk_rq_gspp_';
const CONTROL_TEMPLATE_PREFIX = 'frk_ct_gspp_';

const rawUrl = process.env.DATABASE_URL;
if (!rawUrl) {
  console.error('DATABASE_URL is required');
  process.exit(1);
}

const isLocalhost = /localhost|127\.0\.0\.1|::1/.test(rawUrl);
const ssl = isLocalhost ? undefined : { rejectUnauthorized: false };
const url = ssl !== undefined ? stripSslMode(rawUrl) : rawUrl;
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, ssl }) });

const parse = (key: string, row: unknown) => (M as Record<string, { parse: (r: unknown) => any }>)[key].parse(row);

async function main() {
  console.log('Grundschutz++-only seed →', rawUrl!.replace(/:[^:@]+@/, ':***@').slice(0, 90));

  const frameworkRow = (fw as any[]).find((r) => r.id === FRAMEWORK_ID);
  if (!frameworkRow) {
    throw new Error(`${FRAMEWORK_ID} not found in primitives — run oscal/transform-gspp.ts first`);
  }
  const framework = parse('FrameworkEditorFramework', frameworkRow);
  const requirements = (rq as any[])
    .filter((r) => r.frameworkId === FRAMEWORK_ID)
    .map((r) => parse('FrameworkEditorRequirement', r));
  const controls = (ct as any[])
    .filter((r) => String(r.id).startsWith(CONTROL_TEMPLATE_PREFIX))
    .map((r) => parse('FrameworkEditorControlTemplate', r));
  const links = (rel as { A: string; B: string }[]).filter((p) =>
    String(p.B).startsWith(REQUIREMENT_PREFIX),
  );

  // A requirement with no control template is invisible in gap analysis — it
  // produces no RequirementMap at org init. Fail before writing rather than
  // shipping a framework with silent holes in it.
  const linkedRequirementIds = new Set(links.map((p) => p.B));
  const unlinked = requirements.filter((r) => !linkedRequirementIds.has(r.id));
  if (unlinked.length > 0) {
    throw new Error(
      `${unlinked.length} requirement(s) have no control template link: ` +
        `${unlinked.slice(0, 5).map((r: { id: string }) => r.id).join(', ')}`,
    );
  }

  await prisma.frameworkEditorFramework.upsert({ where: { id: framework.id }, create: framework, update: framework });
  console.log(`  ✓ framework ${framework.id}`);
  for (const r of requirements) await prisma.frameworkEditorRequirement.upsert({ where: { id: r.id }, create: r, update: r });
  console.log(`  ✓ ${requirements.length} requirements`);
  for (const c of controls) await prisma.frameworkEditorControlTemplate.upsert({ where: { id: c.id }, create: c, update: c });
  console.log(`  ✓ ${controls.length} control templates`);
  for (const p of links) {
    await prisma.frameworkEditorControlTemplate.update({ where: { id: p.A }, data: { requirements: { connect: { id: p.B } } } });
  }
  console.log(`  ✓ ${links.length} requirement↔control links`);
  console.log('Done.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
