import { PrismaInstrumentation } from '@prisma/instrumentation';
import { defineConfig } from '@trigger.dev/sdk';
import { sentryInit, sentryOnFailure } from './src/trigger/sentry-hooks';

// IMPORTANT: Keep shared settings in sync with trigger.config.ts
// (project, logLevel, instrumentations, maxDuration, retries, dirs).
// build.extensions are intentionally omitted here — see explanation below.
//
// trigger.dev CLI v4.3.3 bug: the trigger-config-strip esbuild plugin uses
// magicast to parse the config AST, which can't resolve local file imports
// (./customPrismaExtension, ./integrationPlatformExtension) → crash.
// Both extensions are no-ops in dev mode, so omitting them is safe.
export default defineConfig({
  project: 'proj_ynlvaiiezkodfesfismb', // API project
  logLevel: 'log',
  instrumentations: [new PrismaInstrumentation()],
  maxDuration: 300, // 5 minutes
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
  // Keep parity with trigger.config.ts so dev runs behave the same.
  // The sentryInit hook short-circuits when NODE_ENV !== 'production',
  // so local development doesn't ship events.
  init: sentryInit,
  onFailure: sentryOnFailure,
});
