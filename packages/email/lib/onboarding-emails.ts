import { StartFirstTaskEmail } from '../emails/onboarding/start-first-task';
import { InviteTeamEmail } from '../emails/onboarding/invite-team';
import { ProgressCheckEmail } from '../emails/onboarding/progress-check';
import { getOnboardingEmailTranslations } from '../translations-onboarding';
import { sendEmail } from './resend';

export const sendStartFirstTaskEmail = async (params: {
  name: string;
  email: string;
  organizationName: string;
  framework: string;
  dashboardUrl: string;
  locale?: string;
}) => {
  const { name, email, organizationName, framework, dashboardUrl, locale = 'en' } = params;
  const t = getOnboardingEmailTranslations(locale).startFirstTask;

  try {
    const sent = await sendEmail({
      to: email,
      subject: t.subject(framework),
      react: StartFirstTaskEmail({ name, organizationName, framework, dashboardUrl, locale }),
    });

    if (!sent) return { success: false };
    console.info('[onboarding-email:day3] Sent to', email);
    return { success: true };
  } catch (error) {
    console.error('[onboarding-email:day3] Error:', error);
    return { success: false };
  }
};

export const sendInviteTeamEmail = async (params: {
  name: string;
  email: string;
  organizationName: string;
  inviteUrl: string;
  locale?: string;
}) => {
  const { name, email, organizationName, inviteUrl, locale = 'en' } = params;
  const t = getOnboardingEmailTranslations(locale).inviteTeam;

  try {
    const sent = await sendEmail({
      to: email,
      subject: t.subject,
      react: InviteTeamEmail({ name, organizationName, inviteUrl, locale }),
    });

    if (!sent) return { success: false };
    console.info('[onboarding-email:day7] Sent to', email);
    return { success: true };
  } catch (error) {
    console.error('[onboarding-email:day7] Error:', error);
    return { success: false };
  }
};

export const sendProgressCheckEmail = async (params: {
  name: string;
  email: string;
  organizationName: string;
  controlsDone: number;
  controlsTotal: number;
  dashboardUrl: string;
  locale?: string;
}) => {
  const { name, email, organizationName, controlsDone, controlsTotal, dashboardUrl, locale = 'en' } = params;
  const t = getOnboardingEmailTranslations(locale).progressCheck;

  try {
    const sent = await sendEmail({
      to: email,
      subject: t.subject(organizationName),
      react: ProgressCheckEmail({ name, organizationName, controlsDone, controlsTotal, dashboardUrl, locale }),
    });

    if (!sent) return { success: false };
    console.info('[onboarding-email:day14] Sent to', email);
    return { success: true };
  } catch (error) {
    console.error('[onboarding-email:day14] Error:', error);
    return { success: false };
  }
};
