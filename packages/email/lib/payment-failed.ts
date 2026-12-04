import { PaymentFailedEmail } from '../emails/payment-failed';
import { sendEmail } from './resend';
import { getEmailTranslations, type SupportedLocale } from '../translations';

export const sendPaymentFailedEmail = async (params: {
  name: string;
  email: string;
  organizationName: string;
  amount: string;
  billingUrl: string;
  locale?: SupportedLocale;
}) => {
  const { name, email, organizationName, amount, billingUrl, locale = 'en' } = params;
  const t = getEmailTranslations(locale).paymentFailed;

  try {
    const sent = await sendEmail({
      to: email,
      subject: t.subject(organizationName),
      replyTo: 'malte@matproof.com',
      react: PaymentFailedEmail({
        name,
        organizationName,
        amount,
        billingUrl,
        locale,
      }),
    });

    if (!sent) {
      console.error('[payment-failed-email] Failed to send');
      return { success: false };
    }

    console.info('[payment-failed-email] Sent to', email);
    return { success: true };
  } catch (error) {
    console.error('[payment-failed-email] Error:', error);
    return { success: false };
  }
};
