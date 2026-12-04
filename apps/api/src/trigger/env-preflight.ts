/**
 * Environment preflight for the scheduled email tasks.
 *
 * Trigger.dev tasks do not share the API container's env: every variable must
 * also be set in the Trigger.dev project (prod). When one is missing, the
 * email helpers fail per mail and the tasks used to finish "COMPLETED" with
 * 0 sent. That hid a gap for weeks (28.10.-22.11.2026: no behaviour email,
 * no checkout follow-up and no card-trial reminder ever went out).
 *
 * The tasks now check up front and abort the run, so it shows as FAILED in
 * the dashboard and reaches Sentry, and no dedupe key is burned on a mail
 * that could not be sent.
 */

type Env = Record<string, string | undefined>;

/** Variables `sendEmail` in @matproof/email needs for a default-sender mail. */
export const EMAIL_ENV = ['RESEND_API_KEY', 'RESEND_FROM_DEFAULT'] as const;

/** Upstash Redis used for the behaviour-email dedupe. */
export const REDIS_ENV = ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'] as const;

/** Names of the variables in `required` that are unset or blank. */
export function missingEnv(required: readonly string[], env: Env = process.env): string[] {
  return required.filter((name) => !env[name]?.trim());
}

/** Error text for a run that cannot work, or null when all is set. */
export function preflightError(
  task: string,
  required: readonly string[],
  env: Env = process.env,
): string | null {
  const missing = missingEnv(required, env);
  if (missing.length === 0) return null;
  return `${task}: missing env in this Trigger.dev environment: ${missing.join(', ')}. No email was sent.`;
}
