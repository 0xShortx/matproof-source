/**
 * Sentry initialization for the NestJS backend. Must be imported BEFORE
 * any other module so the auto-instrumentations attach correctly.
 *
 * Pattern follows the Sentry NestJS docs:
 * https://docs.sentry.io/platforms/javascript/guides/nestjs/
 *
 * Toggle off in dev by simply leaving SENTRY_DSN unset — `enabled` will
 * be false and no events ship.
 *
 * IMPORTANT — Bun runtime: `@sentry/profiling-node` is intentionally NOT
 * imported here. It's a NAPI module that calls libuv's `uv_default_loop`,
 * which Bun doesn't yet support (https://github.com/oven-sh/bun/issues/4290).
 * The API container runs on Bun (see apps/api/Dockerfile.kamal.api), so
 * importing the profiler crashes the container at boot with
 * "panic: unsupported uv function: uv_default_loop". Errors + traces still
 * ship without profiling — we just lose CPU profile data, which we can
 * re-enable when Bun ships the missing libuv shim.
 */
import * as Sentry from '@sentry/nestjs';

const dsn = process.env.SENTRY_DSN;
const release = process.env.GIT_SHA ?? process.env.GITHUB_SHA;

Sentry.init({
  dsn,
  environment: process.env.NODE_ENV,
  // Only ship in production. Local dev + tests don't need to spam Sentry.
  enabled: !!dsn && process.env.NODE_ENV === 'production',
  // Tag every event with the deploy SHA so we can group errors by release
  // and find regressions fast after a ship.
  release,
  // 10% trace sample rate matches apps/app's choice — keep performance
  // monitoring meaningful without quota burn.
  tracesSampleRate: 0.1,
});
