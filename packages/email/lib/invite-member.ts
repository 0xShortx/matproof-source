import InviteEmail from '../emails/invite';
import { sendEmail } from './resend';
import { getEmailTranslations, type SupportedLocale } from '../translations';

export const sendInviteMemberEmail = async (params: {
  organizationName: string;
  inviteLink: string;
  inviteeEmail: string;
  locale?: SupportedLocale;
}) => {
  const { organizationName, inviteLink, inviteeEmail, locale = 'en' } = params;
  const t = getEmailTranslations(locale).invite;

  try {
    const sent = await sendEmail({
      to: inviteeEmail,
      subject: `${t.heading(organizationName)}`,
      react: InviteEmail({
        organizationName,
        inviteLink,
        locale,
      }),
    });

    if (!sent) {
      console.error('Failed to send invite email');
      return { success: false };
    }

    return { success: true };
  } catch (error) {
    console.error('Error sending invite email:', error);
    return { success: false };
  }
};
