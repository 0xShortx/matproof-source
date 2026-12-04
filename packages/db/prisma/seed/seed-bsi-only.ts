/**
 * BSI-only seed runner: loads BsiThreatCatalog.json + BsiBaustein.json
 * via upsert and exits. Safe to run against prod — only touches the
 * BSI catalog tables shipped fresh in #115/#122, never the platform
 * FrameworkEditor* primitives.
 *
 * Usage:
 *   DATABASE_URL="<prod-url>" bun packages/db/prisma/seed/seed-bsi-only.ts
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { stripSslMode } from './db-url';
import fs from 'node:fs/promises';
import path from 'node:path';

const rawUrl = process.env.DATABASE_URL;
if (!rawUrl) {
  console.error('DATABASE_URL is required');
  process.exit(1);
}

const isLocalhost = /localhost|127\.0\.0\.1|::1/.test(rawUrl);
const ssl = isLocalhost ? undefined : { rejectUnauthorized: false };
const url = ssl !== undefined ? stripSslMode(rawUrl) : rawUrl;
const adapter = new PrismaPg({ connectionString: url, ssl });
const prisma = new PrismaClient({ adapter });

async function seedFile<T extends { id: string }>(
  fileName: string,
  modelAccessor: 'bsiThreatCatalog' | 'bsiBaustein',
) {
  const filePath = path.join(__dirname, 'primitives', fileName);
  const json = JSON.parse(await fs.readFile(filePath, 'utf-8')) as T[];
  console.log(`Seeding ${json.length} rows from ${fileName} into ${modelAccessor}...`);

  let upserted = 0;
  for (const record of json) {
    // @ts-expect-error — dynamic accessor by name
    await prisma[modelAccessor].upsert({
      where: { id: record.id },
      create: record,
      update: record,
    });
    upserted++;
  }
  console.log(`  ✓ ${upserted} rows upserted`);
}

async function main() {
  console.log('BSI-only seed: loading BsiThreatCatalog + BsiBaustein into target DB');
  console.log(
    'Target:',
    process.env.DATABASE_URL?.replace(/:[^:@]+@/, ':***@').slice(0, 100),
  );

  await seedFile('BsiThreatCatalog.json', 'bsiThreatCatalog');
  await seedFile('BsiBaustein.json', 'bsiBaustein');

  console.log('Done.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
