import { TrialReminderEmail } from '../emails/trial-reminder';
import { sendEmail } from './resend';
import { getEmailTranslations, type SupportedLocale } from '../translations';

type PlanKey = 'free' | 'starter' | 'professional' | 'enterprise';

export const sendTrialReminderEmail = async (params: {
  name: string;
  email: string;
  daysLeft: number;
  plan: PlanKey;
  frameworkNames: string[];
  controlCount: number;
  taskCount: number;
  policyCount: number;
  dashboardUrl: string;
  locale?: SupportedLocale;
}) => {
  const {
    name,
    email,
    daysLeft,
    plan,
    frameworkNames,
    controlCount,
    taskCount,
    policyCount,
    dashboardUrl,
    locale = 'en',
  } = params;
  const t = getEmailTranslations(locale).trialReminder;

  try {
    const sent = await sendEmail({
      to: email,
      subject: t.subject(daysLeft),
      react: TrialReminderEmail({
        name,
        daysLeft,
        plan,
        frameworkNames,
        controlCount,
        taskCount,
        policyCount,
        dashboardUrl,
        locale,
      }),
    });

    if (!sent) {
      console.error('[trial-reminder-email] Failed to send');
      return { success: false };
    }

    console.info(`[trial-reminder-email] Sent to ${email} (${daysLeft} days left)`);
    return { success: true };
  } catch (error) {
    console.error('[trial-reminder-email] Error:', error);
    return { success: false };
  }
};
