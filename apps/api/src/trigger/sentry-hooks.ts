/**
 * Sentry hooks for Trigger.dev tasks.
 *
 * Trigger.dev jobs run in a separate runtime from the NestJS API, so the
 * SentryGlobalFilter registered in app.module.ts does NOT cover them.
 * Without these hooks, every failing scheduled/triggered task (vendor
 * research, device CVE matching, training reminders, etc.) silently
 * disappears — there's no way to see what's failing in prod.
 *
 * The init hook runs once per task run before the task body executes
 * and bootstraps an isolated Sentry client. The onFailure hook runs
 * after a task has exhausted its retries and forwards the error.
 *
 * Both hooks are wired into `trigger.config.ts` (prod) and
 * `trigger.config.dev.ts` (local). NODE_ENV gating mirrors the rest of
 * matproof's Sentry setup: dev runs don't ship anything.
 */
import * as Sentry from '@sentry/node';

let initialized = false;

function ensureInitialized() {
  if (initialized) return;
  initialized = true;

  const dsn = process.env.SENTRY_DSN;
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV,
    enabled: !!dsn && process.env.NODE_ENV === 'production',
    release: process.env.GIT_SHA ?? process.env.GITHUB_SHA,
    tracesSampleRate: 0.1,
  });
}

interface TriggerHookParams {
  task: string;
  ctx: {
    task: { id: string };
    run: { id: string };
    attempt?: { number?: number };
  };
}

interface TriggerFailureParams extends TriggerHookParams {
  error: unknown;
}

export const sentryInit = async ({ ctx }: TriggerHookParams): Promise<void> => {
  ensureInitialized();
  Sentry.getCurrentScope().clear();
  Sentry.setTag('service', 'trigger');
  Sentry.setTag('triggerTaskId', ctx.task.id);
  Sentry.setTag('triggerRunId', ctx.run.id);
  const attemptNumber = ctx.attempt?.number;
  if (attemptNumber !== undefined) {
    Sentry.setTag('triggerAttempt', String(attemptNumber));
  }
};

export const sentryOnFailure = async ({ error, ctx }: TriggerFailureParams): Promise<void> => {
  ensureInitialized();
  Sentry.captureException(error, {
    tags: {
      service: 'trigger',
      triggerTaskId: ctx.task.id,
      triggerRunId: ctx.run.id,
    },
  });
  // Trigger.dev kills the worker right after onFailure returns; give
  // the SDK a beat to actually ship the event.
  await Sentry.flush(2000);
};
