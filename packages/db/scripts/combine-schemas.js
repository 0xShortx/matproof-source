#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const BASE_DIR = path.join(__dirname, '../prisma');
const SCHEMA_DIR = path.join(__dirname, '../prisma/schema');
// Prisma v7 native multi-file: schema.prisma (generator+datasource) lives
// INSIDE the schema directory alongside the model files.
const BASE_SCHEMA = path.join(SCHEMA_DIR, 'schema.prisma');
const OUTPUT_DIR = path.join(__dirname, '../dist');
const OUTPUT_SCHEMA = path.join(OUTPUT_DIR, 'schema.prisma');

console.log('🔨 Combining Prisma schema files...');

// Read the base schema file (generator + datasource)
let combinedSchema = fs.readFileSync(BASE_SCHEMA, 'utf8');

// Read all model files from the schema directory (excluding the base schema itself)
const schemaFiles = fs
  .readdirSync(SCHEMA_DIR)
  .filter((file) => file.endsWith('.prisma') && file !== 'schema.prisma')
  .sort(); // Sort for consistent output

console.log(`📁 Found ${schemaFiles.length} schema files to combine`);

// Append each schema file
schemaFiles.forEach((file) => {
  console.log(`  - Adding ${file}`);
  const content = fs.readFileSync(path.join(SCHEMA_DIR, file), 'utf8');

  // Ensure we have proper line breaks
  combinedSchema += '\n\n';

  // Add a comment separator for clarity
  combinedSchema += `// ===== ${file} =====\n`;
  combinedSchema += content;

  // Ensure content ends with a newline
  if (!content.endsWith('\n')) {
    combinedSchema += '\n';
  }
});

// Ensure the output directory exists
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Write the combined schema ATOMICALLY. Four packages run this script in
// parallel under `turbo run db:generate` and each then copies the output;
// a plain write let one package copy a half-written file (CI 2026-09-08:
// "Type Organization is neither a built-in type…", 3.6k of 5.5k lines).
// rename() is atomic on the same filesystem, so readers see all or nothing.
const tmp = `${OUTPUT_SCHEMA}.${process.pid}.tmp`;
fs.writeFileSync(tmp, combinedSchema);
fs.renameSync(tmp, OUTPUT_SCHEMA);

// Copy the client, index, and types files.
//
// Prisma v7 requires the PrismaPg adapter (Node-only) instead of v6's
// implicit URL-based connection. Construction is wrapped in a Proxy so
// module load doesn't try to read DATABASE_URL — the Docker build runs
// without it during Next.js "collect page data".
const clientFileContent = `import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const globalForPrisma = global as unknown as { prisma?: PrismaClient };

function stripSslMode(connectionString: string): string {
  const url = new URL(connectionString);
  url.searchParams.delete('sslmode');
  return url.toString();
}

function createPrismaClient(): PrismaClient {
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) {
    throw new Error('DATABASE_URL is not set; cannot construct Prisma client at runtime.');
  }
  const isLocalhost = /localhost|127\\.0\\.0\\.1|::1/.test(rawUrl);
  const hasCABundle = !!process.env.NODE_EXTRA_CA_CERTS;
  const ssl = isLocalhost ? undefined : hasCABundle ? true : { rejectUnauthorized: false };
  const url = ssl !== undefined ? stripSslMode(rawUrl) : rawUrl;
  const adapter = new PrismaPg({ connectionString: url, ssl });
  return new PrismaClient({
    adapter,
    transactionOptions: { timeout: 60000 },
  });
}

function getClient(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
  }
  return globalForPrisma.prisma;
}

export const db: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    return Reflect.get(getClient(), prop, receiver);
  },
}) as PrismaClient;
`;
fs.writeFileSync(path.join(OUTPUT_DIR, 'client.ts'), clientFileContent);

// Create an index file that re-exports the db client. This .ts stub is what
// bundler-resolution consumers (apps/app) pick up for types (it shadows the
// tsc-emitted index.d.ts), so it MUST re-export everything index.ts exports —
// including the module catalog + entitlement resolver.
const indexFileContent = `export { db } from './client'
export * from '@prisma/client';
export * from './modules';
export * from './entitlements';
export * from './ai-routing';
`;
fs.writeFileSync(path.join(OUTPUT_DIR, 'index.ts'), indexFileContent);

console.log(`✅ Combined schema written to: ${OUTPUT_SCHEMA}`);
console.log(`📏 Total size: ${Math.round(combinedSchema.length / 1024)}KB`);
console.log(`🎯 Schema ready for distribution - users will generate their own Prisma client`);
