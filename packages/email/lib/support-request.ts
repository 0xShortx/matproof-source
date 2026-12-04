import { SupportRequestEmail, type SupportRequestEmailProps } from '../emails/support-request';
import { sendEmail } from './resend';

export const SUPPORT_INBOX = 'support@matproof.com';

/** Forwards an in-app "Ask a human" question to the support inbox. */
export async function sendSupportRequestEmail(params: SupportRequestEmailProps) {
  const firstLine = params.question.split('\n')[0]?.trim() ?? '';
  const subject = `[Help] ${params.organizationName ?? params.organizationId}: ${firstLine.slice(0, 70)}`;
  return sendEmail({
    to: SUPPORT_INBOX,
    subject,
    react: SupportRequestEmail(params),
    replyTo: params.userEmail,
  });
}
