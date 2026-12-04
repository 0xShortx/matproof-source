import PolicyNotificationEmail from '../emails/policy-notification';
import { sendEmail } from './resend';
import { getEmailTranslations, type SupportedLocale } from '../translations';

export const sendPolicyNotificationEmail = async (params: {
  email: string;
  userName: string;
  policyName: string;
  organizationName: string;
  organizationId: string;
  notificationType: 'new' | 'updated' | 're-acceptance';
  locale?: SupportedLocale;
}) => {
  const { email, userName, policyName, organizationName, organizationId, notificationType, locale = 'en' } =
    params;
  const t = getEmailTranslations(locale).policyNotification;
  const subjectText = t.subject;

  try {
    const sent = await sendEmail({
      to: email,
      subject: subjectText,
      react: PolicyNotificationEmail({
        email,
        userName,
        policyName,
        organizationName,
        organizationId,
        notificationType,
        locale,
      }),
      system: true, // Use system email address
    });

    if (!sent) {
      console.error('Failed to send policy notification email');
      return { success: false };
    }

    return { success: true };
  } catch (error) {
    console.error('Error sending policy notification email:', error);
    return { success: false };
  }
};
