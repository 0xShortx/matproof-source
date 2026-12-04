import {
  StoppedSignupNudgeEmail,
  stoppedSignupCopy,
  type StoppedSignupNudgeProps,
} from '../emails/stopped-signup-nudge';
import { sendEmail } from './resend';
import { generateUnsubscribeToken } from './unsubscribe';

/**
 * Visible unsubscribe link for a lead (may have no account). GET page on the
 * API that marks the lead unsubscribed. The List-Unsubscribe header that
 * sendEmail adds goes to the one-click POST endpoint, which also covers leads.
 */
export function getLeadUnsubscribeUrl(email: string): string {
  const base = process.env.NEXT_PUBLIC_API_URL || 'https://api.matproof.com';
  const token = generateUnsubscribeToken(email);
  return `${base}/v1/email/unsubscribe/lead?email=${encodeURIComponent(email)}&token=${encodeURIComponent(token)}`;
}

/** Send the one-time stopped-signup note. Returns true when Resend accepted it. */
export const sendStoppedSignupNudgeEmail = async (
  params: Omit<StoppedSignupNudgeProps, 'unsubscribeUrl'> & { email: string },
): Promise<boolean> => {
  const { email, ...props } = params;
  try {
    const sent = await sendEmail({
      to: email,
      subject: stoppedSignupCopy[props.locale ?? 'en'][props.variant].subject,
      replyTo: 'malte@matproof.com',
      react: StoppedSignupNudgeEmail({ ...props, unsubscribeUrl: getLeadUnsubscribeUrl(email) }),
    });
    if (!sent) {
      console.error('[stopped-signup-nudge] Failed to send');
      return false;
    }
    console.info(`[stopped-signup-nudge] Sent (${props.variant}, ${props.locale ?? 'en'})`);
    return true;
  } catch (error) {
    console.error('[stopped-signup-nudge] Error:', error);
    return false;
  }
};
