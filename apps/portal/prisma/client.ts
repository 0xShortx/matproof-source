// Local PrismaClient construction. Do NOT switch this to
// `export { db } from '@matproof/db'`; see apps/app/prisma/client.ts
// for the full incident write-up. Even though apps/portal happened
// to keep working through PR #57's regression (different next.config),
// the underlying monorepo-bundling issue is the same — keep this
// inline construction in lockstep with apps/app.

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
  return new PrismaClient({
    adapter,
    transactionOptions: { timeout: 60000 },
  }).$extends(withSoftDelete) as unknown as PrismaClient;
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
