/**
 * One-shot: render & send the welcome email to a single test recipient.
 * Used to preview the template before the bulk backfill.
 *
 * Run:
 *   DATABASE_URL=... RESEND_API_KEY=... RESEND_FROM_DEFAULT=... \
 *     bun run scripts/test-welcome-email.ts <to-email>
 */

import { sendWelcomeEmail } from '@matproof/email/lib/welcome';

const TO = process.argv[2];
if (!TO) {
  console.error('Usage: bun run scripts/test-welcome-email.ts <to-email>');
  process.exit(1);
}

console.log(`[test-welcome] Sending preview to ${TO}`);

const result = await sendWelcomeEmail({
  name: 'Malte',
  email: TO,
  organizationName: 'Test Org',
  plan: 'starter',
  frameworks: ['DORA', 'NIS2', 'ISO 27001'],
  dashboardUrl: 'https://app.matproof.com/org_test',
  locale: 'en',
});

console.log('[test-welcome] Result:', result);
process.exit(result.success ? 0 : 1);
