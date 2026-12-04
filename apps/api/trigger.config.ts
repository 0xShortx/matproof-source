// Production trigger.dev deploy config.
//
// IMPORTANT: Do NOT let compiled .js/.d.ts/.js.map artifacts of this file
// exist alongside it. The CLI's trigger-config-strip plugin will parse the
// .js file instead and crash. These artifacts are gitignored.
//
// Uses the official @trigger.dev/build prismaExtension (not our custom one)
// to ensure Prisma client is generated inside the deploy container.
//
// Keep trigger.config.dev.ts in sync for shared settings.
import { PrismaInstrumentation } from '@prisma/instrumentation';
import { defineConfig } from '@trigger.dev/sdk';
import { prismaExtension } from '@trigger.dev/build/extensions/prisma';
import { syncEnvVars } from '@trigger.dev/build/extensions/core';
import { sentryInit, sentryOnFailure } from './src/trigger/sentry-hooks';

export default defineConfig({
  project: 'proj_ynlvaiiezkodfesfismb',
  // Prisma v7 requires Node 20.19+ / 22.12+ / 24+. Trigger.dev's
  // default runtime is Node 21.7.3 which fails the prisma preinstall
  // check. node-22 = Node 22.16 which satisfies the constraint.
  runtime: 'node-22',
  logLevel: 'log',
  instrumentations: [new PrismaInstrumentation()],
  maxDuration: 300,
  build: {
    extensions: [
      // Skip env validation during task indexing (fresh build container has no
      // runtime secrets; env.mjs honors SKIP_ENV_VALIDATION). Indexing needs
      // only task metadata. Mirrors apps/app/trigger.config.ts.
      syncEnvVars(() => ({ SKIP_ENV_VALIDATION: '1' })),
      // Tell the build container to run `prisma generate` against our
      // workspace schema. Without `schema:` it can't find the schema and
      // every task fails to import @prisma/client at runtime ("Cannot
      // find module '.prisma/client/default'"). `version:` must match
      // packages/db/package.json's @prisma/client version. Following the
      // canonical Trigger.dev monorepo+Prisma example.
      // Type-cast: PrismaExtensionOptions union of legacy/modern modes
      // mismatches our (version + schema) shape; the runtime accepts it
      // (matches the canonical Trigger.dev turborepo+prisma example).
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prismaExtension({
        version: '7.6.0',
        // Point at the combined single-file schema produced by
        // packages/db's `bun run build` (combine-schemas.js merges all
        // 39 .prisma model files into dist/schema.prisma). Prisma v7's
        // native multi-file directory layout isn't supported by the
        // prismaExtension's `schema:` option (it copies one file, not
        // a whole tree), so the combined file is the path of least
        // resistance. CI must run packages/db build before deploy.
        schema: '../../packages/db/dist/schema.prisma',
      } as any),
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
  dirs: ['./src/trigger'],
  // Forward task failures to Sentry. Without these hooks Trigger.dev
  // task errors are invisible in Sentry because they run outside the
  // NestJS process where SentryGlobalFilter is registered.
  init: sentryInit,
  onFailure: sentryOnFailure,
});
