import AllPolicyNotificationEmail from '../emails/all-policy-notification';
import { sendEmail } from './resend';
import { getEmailTranslations, type SupportedLocale } from '../translations';

export const sendAllPolicyNotificationEmail = async (params: {
  email: string;
  userName: string;
  organizationName: string;
  organizationId: string;
  locale?: SupportedLocale;
}) => {
  const { email, userName, organizationName, organizationId, locale = 'en' } = params;
  const t = getEmailTranslations(locale).allPolicyNotification;
  const subjectText = t.subject;

  try {
    const sent = await sendEmail({
      to: email,
      subject: subjectText,
      react: AllPolicyNotificationEmail({
        email,
        userName,
        organizationName,
        organizationId,
        locale,
      }),
      system: true, // Use system email address
    });

    if (!sent) {
      console.error('Failed to send all-policy notification email');
      return { success: false };
    }

    return { success: true };
  } catch (error) {
    console.error('Error sending all-policy notification email:', error);
    return { success: false };
  }
};
