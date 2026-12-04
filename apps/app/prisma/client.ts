// Local PrismaClient construction. Do NOT switch this to
// `export { db } from '@matproof/db'` — that re-export was removed on
// 2026-04-28 (commit 00b990bc6) for monorepo-bundling reasons, and
// re-introducing it on 2026-05-02 (PR #57) silently broke Better Auth
// for ~43h: the Turbopack-style chunk for apps/app/src/utils/auth.ts
// captured `db` as undefined at module-init via the @matproof/db
// barrel's getter export, so every `prismaAdapter` call threw
// `TypeError: Cannot read properties of undefined (reading 'Session')`
// at request time.
//
// The soft-delete extension is inlined below (mirrors
// packages/db/src/client.ts) so apps/app keeps the soft-delete
// behaviour without depending on the @matproof/db barrel re-export.

import { PrismaClient, Prisma } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const SOFT_DELETE_MODELS = ['FrameworkInstance', 'Control', 'Policy', 'Task'];
const SYNC_ARCHIVE_MODELS = ['Control', 'Policy', 'Task', 'RequirementMap'];
const AUTO_FILTER_MODELS = new Set<string>([
  ...SOFT_DELETE_MODELS,
  ...SYNC_ARCHIVE_MODELS,
]);

const FIND_OPERATIONS = [
  'findFirst',
  'findMany',
  'findUnique',
  'findFirstOrThrow',
  'findUniqueOrThrow',
  'count',
  'aggregate',
  'groupBy',
];

const withSoftDelete = Prisma.defineExtension({
  name: 'soft-delete',
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        if (!model || !AUTO_FILTER_MODELS.has(model)) {
          return query(args);
        }
        if (FIND_OPERATIONS.includes(operation)) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const where = (args as any).where ?? {};
          let mutated = where;
          if (SOFT_DELETE_MODELS.includes(model) && !('deletedAt' in mutated)) {
            mutated = { ...mutated, deletedAt: null };
          }
          if (SYNC_ARCHIVE_MODELS.includes(model) && !('archivedAt' in mutated)) {
            mutated = { ...mutated, archivedAt: null };
          }
          if (mutated !== where) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (args as any).where = mutated;
          }
        }
        return query(args);
      },
    },
  },
});

const globalForPrisma = global as unknown as { prisma?: PrismaClient };

function stripSslMode(connectionString: string): string {
  const url = new URL(connectionString);
  url.searchParams.delete('sslmode');
  return url.toString();
}

function createPrismaClient(): PrismaClient {
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) {
    throw new Error(
      'DATABASE_URL is not set; cannot construct Prisma client at runtime.',
    );
  }
  const isLocalhost = /localhost|127\.0\.0\.1|::1/.test(rawUrl);
  const hasCABundle = !!process.env.NODE_EXTRA_CA_CERTS;
  const ssl = isLocalhost ? undefined : hasCABundle ? true : { rejectUnauthorized: false };
  const url = ssl !== undefined ? stripSslMode(rawUrl) : rawUrl;
  const adapter = new PrismaPg({ connectionString: url, ssl });
  // Cast back to PrismaClient — the $extends return type is too complex
  // for TypeScript to represent without poisoning every downstream
  // consumer. The runtime behaviour (soft-delete query middleware) is
  // unaffected by the cast.
  return new PrismaClient({
    adapter,
    transactionOptions: { timeout: 60000 },
  }).$extends(withSoftDelete) as unknown as PrismaClient;
}

// Lazy proxy. Construction is deferred until first property access so the
// Docker build's "collect page data" step doesn't try to read DATABASE_URL.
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
