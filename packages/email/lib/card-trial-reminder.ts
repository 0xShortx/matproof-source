import {
  CardTrialReminderEmail,
  cardTrialReminderCopy,
  type CardTrialReminderProps,
} from '../emails/card-trial-reminder';
import { sendEmail } from './resend';

/**
 * Send the card-upfront trial reminder (3 days / 1 day before the first
 * charge). Transactional: it is a promise made on the checkout page, so it
 * goes out from the system sender and is not a marketing email.
 */
export const sendCardTrialReminderEmail = async (
  params: CardTrialReminderProps & { email: string },
) => {
  const { email, ...props } = params;
  const locale = props.locale === 'de' ? 'de' : 'en';
  const t = cardTrialReminderCopy[locale];

  try {
    const sent = await sendEmail({
      to: email,
      subject: t.subject(props.daysLeft, props.amount, props.chargeDate),
      replyTo: 'malte@matproof.com',
      react: CardTrialReminderEmail({ ...props, locale }),
    });

    if (!sent) {
      console.error('[card-trial-reminder-email] Failed to send');
      return { success: false };
    }

    console.info(`[card-trial-reminder-email] Sent to ${email} (${props.daysLeft} days left)`);
    return { success: true };
  } catch (error) {
    console.error('[card-trial-reminder-email] Error:', error);
    return { success: false };
  }
};
