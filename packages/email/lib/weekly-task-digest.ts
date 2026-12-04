import WeeklyTaskDigestEmail from '../emails/reminders/weekly-task-digest';
import { sendEmail } from './resend';
import { getEmailTranslations, type SupportedLocale } from '../translations';

export const sendWeeklyTaskDigestEmail = async (params: {
  email: string;
  userName: string;
  organizationName: string;
  organizationId: string;
  tasks: Array<{
    id: string;
    title: string;
  }>;
  locale?: SupportedLocale;
}) => {
  const { email, userName, organizationName, organizationId, tasks, locale = 'en' } = params;
  const t = getEmailTranslations(locale).weeklyTaskDigest;
  const subjectText = t.subject(tasks.length);

  try {
    const sent = await sendEmail({
      to: email,
      subject: subjectText,
      react: WeeklyTaskDigestEmail({
        email,
        userName,
        organizationName,
        organizationId,
        tasks,
        locale,
      }),
      system: true,
    });

    if (!sent) {
      console.error('Failed to send weekly task digest email');
      return { success: false };
    }

    return { success: true };
  } catch (error) {
    console.error('Error sending weekly task digest email:', error);
    return { success: false };
  }
};
