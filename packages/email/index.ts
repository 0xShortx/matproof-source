// Email templates
export * from './emails/account-closed';
export * from './emails/all-policy-notification';
export * from './emails/closure-cancelled';
export * from './emails/closure-scheduled';
export * from './emails/invite';
export * from './emails/invite-portal';
export * from './emails/magic-link';
export * from './emails/otp';
export * from './emails/plan-upgrade';
export * from './emails/trial-reminder';
export * from './emails/card-trial-reminder';
export * from './emails/stopped-signup-nudge';
export * from './emails/checkout-abandoned';
export * from './emails/policy-notification';
export * from './emails/training-completed';
export * from './emails/unassigned-items-notification';
export * from './emails/waitlist';
export * from './emails/welcome';

// Email sending functions
export * from './lib/all-policy-notification';
export * from './lib/app-url';
export * from './lib/closure-emails';
export * from './lib/check-unsubscribe';
export * from './lib/invite-member';
export * from './lib/magic-link';
export * from './lib/plan-upgrade';
export * from './lib/trial-reminder';
export * from './lib/card-trial-reminder';
export * from './lib/stopped-signup-nudge';
export * from './lib/checkout-abandoned';
export * from './lib/policy-notification';
export * from './lib/resend';
export * from './lib/training-completed';
export * from './lib/unassigned-items-notification';
export * from './lib/unsubscribe';
export * from './lib/waitlist';
export * from './lib/weekly-task-digest';
export * from './lib/welcome';
export * from './lib/ai-classification-complete';

// Translations
export * from './translations';
export * from './translations-onboarding';

// Onboarding email templates
export * from './emails/onboarding/start-first-task';
export * from './emails/onboarding/invite-team';
export * from './emails/onboarding/progress-check';

// Onboarding email sending functions
export * from './lib/onboarding-emails';

// Behaviour-triggered onboarding emails
export * from './translations-behaviour';
export * from './emails/onboarding/connect-provider';
export * from './emails/onboarding/first-fix';
export * from './emails/onboarding/usage-summary';
export * from './emails/onboarding/win-back';
export * from './lib/behaviour-emails';

// In-app help panel
export * from './emails/support-request';
export * from './lib/support-request';
