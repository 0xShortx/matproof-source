import { AccountClosedEmail } from '../emails/account-closed';
import { ClosureCancelledEmail } from '../emails/closure-cancelled';
import { ClosureScheduledEmail } from '../emails/closure-scheduled';
import { getEmailTranslations, type SupportedLocale } from '../translations';
import { sendEmail } from './resend';

export const sendClosureScheduledEmail = async (params: {
  name: string | null;
  email: string;
  organizationName: string;
  daysLeft: number;
  scheduledFor: Date;
  keepUrl: string;
  locale?: SupportedLocale;
}) => {
  const {
    name,
    email,
    organizationName,
    daysLeft,
    scheduledFor,
    keepUrl,
    locale = 'en',
  } = params;
  const t = getEmailTranslations(locale).closureScheduled;
  const scheduledForText = scheduledFor.toLocaleDateString(
    localeToBcp(locale),
    { year: 'numeric', month: 'long', day: 'numeric' },
  );

  try {
    const sent = await sendEmail({
      to: email,
      subject: t.subject(daysLeft),
      replyTo: 'malte@matproof.com',
      react: ClosureScheduledEmail({
        name: name ?? 'there',
        organizationName,
        daysLeft,
        scheduledForText,
        keepUrl,
        locale,
      }),
    });
    if (!sent) {
      console.error('[closure-scheduled-email] failed');
      return { success: false };
    }
    console.info('[closure-scheduled-email] sent to', email, 'daysLeft=', daysLeft);
    return { success: true };
  } catch (err) {
    console.error('[closure-scheduled-email] error', err);
    return { success: false };
  }
};

// Alias used by InternalClosuresService for the 7/3/1-day reminders. Same
// template body, different daysLeft.
export const sendClosureReminderEmail = sendClosureScheduledEmail;

export const sendClosureCancelledEmail = async (params: {
  name: string | null;
  email: string;
  organizationName: string;
  locale?: SupportedLocale;
}) => {
  const { name, email, organizationName, locale = 'en' } = params;
  const t = getEmailTranslations(locale).closureCancelled;

  try {
    const sent = await sendEmail({
      to: email,
      subject: t.subject(organizationName),
      replyTo: 'malte@matproof.com',
      react: ClosureCancelledEmail({
        name: name ?? 'there',
        organizationName,
        locale,
      }),
    });
    if (!sent) return { success: false };
    return { success: true };
  } catch (err) {
    console.error('[closure-cancelled-email] error', err);
    return { success: false };
  }
};

export const sendAccountClosedEmail = async (params: {
  name: string | null;
  email: string;
  orgName: string;
  locale?: SupportedLocale;
}) => {
  const { name, email, orgName, locale = 'en' } = params;
  const t = getEmailTranslations(locale).accountClosed;

  try {
    const sent = await sendEmail({
      to: email,
      subject: t.subject,
      replyTo: 'malte@matproof.com',
      react: AccountClosedEmail({
        name: name ?? 'there',
        organizationName: orgName,
        locale,
      }),
    });
    if (!sent) return { success: false };
    return { success: true };
  } catch (err) {
    console.error('[account-closed-email] error', err);
    return { success: false };
  }
};

function localeToBcp(locale: SupportedLocale): string {
  return { en: 'en-US', de: 'de-DE', fr: 'fr-FR', es: 'es-ES', nl: 'nl-NL', it: 'it-IT' }[locale];
}
