/**
 * NIS2-DE-only seed runner: upserts the "NIS2 (Germany / BSIG)" overlay
 * framework + its requirements + control templates + the requirement↔control
 * links, and NOTHING else. Safe to run against prod — it only touches the
 * frk_nis2de_bsig_2025 framework and its frk_rq_nis2de_* / frk_ct_nis2de_*
 * rows (idempotent upsert); it never overwrites the other platform frameworks
 * the way the full seed.ts does.
 *
 * Usage:
 *   DATABASE_URL="<target-db-url>" bun packages/db/prisma/seed/seed-nis2de-only.ts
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

const FRAMEWORK_ID = 'frk_nis2de_bsig_2025';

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
  console.log('NIS2-DE-only seed →', rawUrl!.replace(/:[^:@]+@/, ':***@').slice(0, 90));

  const framework = parse('FrameworkEditorFramework', (fw as any[]).find((r) => r.id === FRAMEWORK_ID));
  const requirements = (rq as any[])
    .filter((r) => r.frameworkId === FRAMEWORK_ID)
    .map((r) => parse('FrameworkEditorRequirement', r));
  const controls = (ct as any[])
    .filter((r) => String(r.id).startsWith('frk_ct_nis2de_'))
    .map((r) => parse('FrameworkEditorControlTemplate', r));
  const links = (rel as { A: string; B: string }[]).filter((p) => String(p.B).startsWith('frk_rq_nis2de_'));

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
