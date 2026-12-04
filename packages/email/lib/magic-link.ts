import { MagicLinkEmail } from '../emails/magic-link';
import { sendEmail } from './resend';
import { getEmailTranslations, type SupportedLocale } from '../translations';

export const sendMagicLinkEmail = async (params: {
  url: string;
  email: string;
  inviteCode?: string;
  locale?: SupportedLocale;
}) => {
  const { url, email, inviteCode, locale = 'en' } = params;
  const t = getEmailTranslations(locale).magicLink;

  try {
    const sent = await sendEmail({
      to: email,
      subject: t.heading,
      react: MagicLinkEmail({ url, email, inviteCode, locale }),
    });

    if (!sent) {
      console.error('Failed to send magic link email');
      return { success: false };
    }

    return { success: true };
  } catch (error) {
    console.error('Error sending magic link email:', error);
    return { success: false };
  }
};
