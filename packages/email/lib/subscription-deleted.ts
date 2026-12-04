import { SubscriptionDeletedEmail } from '../emails/subscription-deleted';
import { sendEmail } from './resend';
import { getEmailTranslations, type SupportedLocale } from '../translations';

export const sendSubscriptionDeletedEmail = async (params: {
  name: string;
  email: string;
  organizationName: string;
  reactivateUrl: string;
  reason?: 'customer' | 'payment_failed';
  locale?: SupportedLocale;
}) => {
  const { name, email, organizationName, reactivateUrl, reason = 'customer', locale = 'en' } = params;
  const t = getEmailTranslations(locale).subscriptionDeleted;

  try {
    const sent = await sendEmail({
      to: email,
      subject: t.subject(organizationName),
      replyTo: 'malte@matproof.com',
      react: SubscriptionDeletedEmail({
        name,
        organizationName,
        reactivateUrl,
        reason,
        locale,
      }),
    });

    if (!sent) {
      console.error('[subscription-deleted-email] Failed to send');
      return { success: false };
    }

    console.info('[subscription-deleted-email] Sent to', email);
    return { success: true };
  } catch (error) {
    console.error('[subscription-deleted-email] Error:', error);
    return { success: false };
  }
};
