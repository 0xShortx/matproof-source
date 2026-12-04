/**
 * One-shot: send preview renders of the two new Stripe webhook emails to a
 * test recipient before they go live.
 *
 * Run:
 *   DATABASE_URL=... RESEND_API_KEY=... RESEND_FROM_DEFAULT=... \
 *     bun run scripts/test-stripe-emails.ts <to-email>
 */

import { sendPaymentFailedEmail } from '@matproof/email/lib/payment-failed';
import { sendSubscriptionDeletedEmail } from '@matproof/email/lib/subscription-deleted';

const TO = process.argv[2];
if (!TO) {
  console.error('Usage: bun run scripts/test-stripe-emails.ts <to-email>');
  process.exit(1);
}

console.log(`[test] Sending payment-failed preview to ${TO}`);
const r1 = await sendPaymentFailedEmail({
  name: 'Malte',
  email: TO,
  organizationName: 'Test Org',
  amount: '480.00',
  billingUrl: 'https://app.matproof.com/en/upgrade/org_test',
  locale: 'en',
});
console.log('[test] payment-failed result:', r1);

console.log(`[test] Sending subscription-deleted (customer) preview to ${TO}`);
const r2 = await sendSubscriptionDeletedEmail({
  name: 'Malte',
  email: TO,
  organizationName: 'Test Org',
  reactivateUrl: 'https://app.matproof.com/en/upgrade/org_test',
  reason: 'customer',
  locale: 'en',
});
console.log('[test] subscription-deleted (customer) result:', r2);

console.log(`[test] Sending subscription-deleted (payment_failed) preview to ${TO}`);
const r3 = await sendSubscriptionDeletedEmail({
  name: 'Malte',
  email: TO,
  organizationName: 'Test Org',
  reactivateUrl: 'https://app.matproof.com/en/upgrade/org_test',
  reason: 'payment_failed',
  locale: 'en',
});
console.log('[test] subscription-deleted (payment_failed) result:', r3);

process.exit(0);
