import { PrismaInstrumentation } from '@prisma/instrumentation';
import { puppeteer } from '@trigger.dev/build/extensions/puppeteer';
import { defineConfig } from '@trigger.dev/sdk';
import { prismaExtension } from '@trigger.dev/build/extensions/prisma';
import { syncEnvVars } from '@trigger.dev/build/extensions/core';

export default defineConfig({
  // apps/app has its own Trigger.dev project so its deployments don't get
  // overwritten by apps/api's. Trigger.dev v4 only allows one "current"
  // version per project, and the second deploy clobbers the first — see
  // commit 02a50dbcb for the original mistake (assumed task pooling).
  // apps/api keeps the original ref (proj_ynlvaiiezkodfesfismb).
  project: 'proj_vjvrdroatqgsewlupasv',
  // Prisma v7 requires Node 20.19+ / 22.12+ / 24+. Trigger.dev's
  // default runtime is Node 21.7.3 which fails the prisma preinstall
  // check. node-22 = Node 22.16 which satisfies the constraint.
  runtime: 'node-22',
  logLevel: 'log',
  instrumentations: [new PrismaInstrumentation()],
  maxDuration: 300, // 5 minutes
  build: {
    extensions: [
      // Skip env validation during task INDEXING — the index build runs in a
      // fresh container without the app's runtime secrets (AUTH_SECRET etc.),
      // and env.mjs (skipValidation: !!CI || !!SKIP_ENV_VALIDATION) would
      // otherwise throw "Invalid environment variables" and fail the deploy.
      // Indexing only needs task metadata, not real secrets.
      syncEnvVars(() => ({ SKIP_ENV_VALIDATION: '1' })),
      // Tell the build container to run `prisma generate` against our
      // workspace schema. `version:` must match packages/db/package.json's
      // @prisma/client version. Following the canonical Trigger.dev
      // monorepo+Prisma example.
      // Type-cast: PrismaExtensionOptions union mismatches our
      // (version + schema) shape; the runtime accepts it (matches the
      // canonical Trigger.dev turborepo+prisma example).
      prismaExtension({
        version: '7.6.0',
        // Point at the combined single-file schema produced by
        // packages/db's `bun run build`. See apps/api/trigger.config.ts
        // for the rationale.
        schema: '../../packages/db/dist/schema.prisma',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any),
      puppeteer(),
    ],
  },
  retries: {
    enabledInDev: true,
    default: {
      maxAttempts: 3,
      minTimeoutInMs: 1000,
      maxTimeoutInMs: 10000,
      factor: 2,
      randomize: true,
    },
  },
  dirs: ['./src/jobs', './src/trigger'],
});
