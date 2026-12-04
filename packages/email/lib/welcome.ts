import { WelcomeEmail } from '../emails/welcome';
import { sendEmail } from './resend';
import { getEmailTranslations, type SupportedLocale } from '../translations';

type PlanKey = 'free' | 'starter' | 'professional' | 'enterprise';

export const sendWelcomeEmail = async (params: {
  name: string;
  email: string;
  organizationName: string;
  plan: PlanKey;
  frameworks: string[];
  dashboardUrl: string;
  locale?: SupportedLocale;
}) => {
  const {
    name,
    email,
    organizationName,
    plan,
    frameworks,
    dashboardUrl,
    locale = 'en',
  } = params;
  const t = getEmailTranslations(locale).welcome;

  try {
    const sent = await sendEmail({
      to: email,
      subject: t.subject(organizationName),
      replyTo: 'malte@matproof.com',
      react: WelcomeEmail({
        name,
        organizationName,
        plan,
        frameworks,
        dashboardUrl,
        locale,
      }),
    });

    if (!sent) {
      console.error('[welcome-email] Failed to send welcome email');
      return { success: false };
    }

    console.info('[welcome-email] Sent to', email);
    return { success: true };
  } catch (error) {
    console.error('[welcome-email] Error:', error);
    return { success: false };
  }
};
