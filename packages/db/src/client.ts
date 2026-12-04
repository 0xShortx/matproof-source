// CJS interop for @prisma/client. Prisma v7 ships its client as CJS
// (default.js does `module.exports = ...`); the matching .d.ts is ESM.
// Most bundlers (Next, NestJS) fix this transparently, but trigger.dev's
// esbuild bundler — even when @prisma/client is marked external by the
// prismaExtension — still synthesizes a literal `import { PrismaClient }
// from "@prisma/client"` line that fails at runtime because the CJS
// runtime doesn't provide that as an ESM named export.
//
// Using createRequire makes the import opaque to esbuild's static
// analysis, so the bundled chunk emits `require('@prisma/client')`
// (which works against the CJS runtime) instead. Types stay correct
// via the separate `import type` line.
import { PrismaPg } from '@prisma/adapter-pg';
import type { PrismaClient as PrismaClientType, Prisma as PrismaNamespace } from '@prisma/client';

// Bundler-opaque CJS require. esbuild can't statically analyze
// `eval('require')` so it leaves the call as-is in the chunk, which
// resolves at runtime against the CJS @prisma/client module. Without
// this trick, esbuild rewrites the import to a literal
// `import { PrismaClient } from "@prisma/client"` line that fails
// because the v7 client is CJS underneath while the bundle is ESM.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const requireCjs: NodeRequire = (eval as any)('require');
const { PrismaClient, Prisma } = requireCjs('@prisma/client') as {
  PrismaClient: typeof PrismaClientType;
  Prisma: typeof PrismaNamespace;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ExtendedPrismaClient = any;

const globalForPrisma = global as unknown as { prisma: ExtendedPrismaClient };

// Models that support soft delete via deletedAt field (user-initiated delete)
const SOFT_DELETE_MODELS = ['FrameworkInstance', 'Control', 'Policy', 'Task'];

// Models with sync-driven archive via archivedAt (set by FrameworkSyncOperation
// when a template is removed from the framework's latest version). Distinct
// from soft-delete: archived rows survive rollback and are restored when a
// sync is reversed within rollbackExpiresAt.
const SYNC_ARCHIVE_MODELS = ['Control', 'Policy', 'Task', 'RequirementMap'];

// Union of models that need any auto-filter
const AUTO_FILTER_MODELS = new Set<string>([
  ...SOFT_DELETE_MODELS,
  ...SYNC_ARCHIVE_MODELS,
]);

// Query operations that should auto-filter soft-deleted / archived records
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

/**
 * Prisma extension that auto-filters soft-deleted and sync-archived records.
 * All find/count queries on soft-delete models automatically exclude rows
 * where deletedAt is not null; queries on sync-archive models exclude rows
 * where archivedAt is not null.
 *
 * To bypass either filter (restore operations, sync engine internals,
 * admin views), include an explicit `deletedAt` / `archivedAt` condition
 * in the where clause — the extension will not overwrite it.
 *
 * Limitation: this extension applies to top-level operations only. Relation
 * `include` blocks bypass the filter; if you `include` archived/deleted
 * sub-relations you'll get back hidden rows. Add an explicit `where` to
 * the include in those cases.
 */
const withSoftDelete = Prisma.defineExtension({
  name: 'soft-delete',
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        if (!model || !AUTO_FILTER_MODELS.has(model)) {
          return query(args);
        }

        if (FIND_OPERATIONS.includes(operation)) {
          const where = (args as any).where ?? {};
          let mutated = where;
          if (SOFT_DELETE_MODELS.includes(model) && !('deletedAt' in mutated)) {
            mutated = { ...mutated, deletedAt: null };
          }
          if (SYNC_ARCHIVE_MODELS.includes(model) && !('archivedAt' in mutated)) {
            mutated = { ...mutated, archivedAt: null };
          }
          if (mutated !== where) {
            (args as any).where = mutated;
          }
        }

        return query(args);
      },
    },
  },
});

function stripSslMode(connectionString: string): string {
  const url = new URL(connectionString);
  url.searchParams.delete('sslmode');
  return url.toString();
}

function createPrismaClient(): ExtendedPrismaClient {
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) {
    throw new Error(
      'DATABASE_URL is not set; cannot construct Prisma client at runtime.',
    );
  }
  const isLocalhost = /localhost|127\.0\.0\.1|::1/.test(rawUrl);
  // Use verified SSL when NODE_EXTRA_CA_CERTS is set (Docker with CA bundle),
  // otherwise fall back to unverified SSL (Trigger.dev workers, Vercel, etc.).
  const hasCABundle = !!process.env.NODE_EXTRA_CA_CERTS;
  const ssl = isLocalhost ? undefined : hasCABundle ? true : { rejectUnauthorized: false };
  // Strip sslmode to avoid conflicts with the explicit ssl option
  const url = ssl !== undefined ? stripSslMode(rawUrl) : rawUrl;
  const adapter = new PrismaPg({ connectionString: url, ssl });
  return new PrismaClient({
    adapter,
    transactionOptions: { timeout: 60000 },
  }).$extends(withSoftDelete);
}

// Lazy proxy. Construction is deferred until first property access so the
// Docker build's "collect page data" step doesn't try to read DATABASE_URL.
function getClient(): ExtendedPrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
  }
  return globalForPrisma.prisma;
}

export const db: ExtendedPrismaClient = new Proxy({} as any, {
  get(_target, prop, receiver) {
    return Reflect.get(getClient(), prop, receiver);
  },
});
