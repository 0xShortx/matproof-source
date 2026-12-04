/** Slug of the template org built by packages/db/prisma/seed/seed-demo-template.ts. */
export const DEMO_TEMPLATE_SLUG = 'demo-template';

/** A sandbox lives this long, then the daily cleanup deletes it. */
export const DEMO_TTL_DAYS = 7;
export const DEMO_TTL_MS = DEMO_TTL_DAYS * 24 * 60 * 60 * 1000;

/** AI messages (chat, policy AI, questionnaire answers) allowed per sandbox. */
export const DEMO_AI_MESSAGE_CAP = 20;

/** Keep in sync with packages/email/lib/demo-recipient.ts. */
export const DEMO_EMAIL_DOMAIN = 'demo.matproof.invalid';

/** Framework the "Set this up for your company" CTA preselects (ISO 27001). */
export const DEMO_PRIMARY_FRAMEWORK_ID = 'frk_681ecc34e85064efdbb76993';

export const DEMO_BLOCKED_CODE = 'DEMO_BLOCKED';
export const DEMO_AI_LIMIT_CODE = 'DEMO_AI_LIMIT';

export const DEMO_BLOCKED_MESSAGE =
  'This is not available in the demo. Connect your real systems in your own trial.';

/** Redis key for the per-sandbox AI counter. Shared with apps/app/src/lib/demo-guard.ts. */
export function demoAiCounterKey(organizationId: string): string {
  return `demo-sandbox:ai:${organizationId}`;
}
