import {
  CheckoutAbandonedEmail,
  checkoutAbandonedCopy,
  type CheckoutAbandonedProps,
} from '../emails/checkout-abandoned';
import { sendEmail } from './resend';

/**
 * Send the checkout follow-up (mail 1 or 2). Returns true when Resend
 * accepted it. sendEmail adds the List-Unsubscribe header; the caller checks
 * isUserUnsubscribed first.
 */
export const sendCheckoutAbandonedEmail = async (
  params: CheckoutAbandonedProps & { email: string },
): Promise<boolean> => {
  const { email, ...props } = params;
  const t = checkoutAbandonedCopy[props.locale ?? 'en'] ?? checkoutAbandonedCopy.en;
  try {
    const sent = await sendEmail({
      to: email,
      subject: props.mail === 2 ? t.subject2 : t.subject1,
      replyTo: 'malte@matproof.com',
      react: CheckoutAbandonedEmail(props),
    });
    if (!sent) {
      console.error('[checkout-abandoned] Failed to send');
      return false;
    }
    console.info(`[checkout-abandoned] Sent mail ${props.mail} (${props.locale ?? 'en'})`);
    return true;
  } catch (error) {
    console.error('[checkout-abandoned] Error:', error);
    return false;
  }
};
