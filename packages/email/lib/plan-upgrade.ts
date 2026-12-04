import { PlanUpgradeEmail } from '../emails/plan-upgrade';
import { sendEmail } from './resend';
import { getEmailTranslations, type SupportedLocale } from '../translations';

type PlanKey = 'free' | 'starter' | 'professional' | 'enterprise';

const PLAN_LABELS: Record<PlanKey, string> = {
  free: 'Free',
  starter: 'Starter',
  professional: 'Professional',
  enterprise: 'Enterprise',
};

export const sendPlanUpgradeEmail = async (params: {
  name: string;
  email: string;
  plan: PlanKey;
  features: string[];
  dashboardUrl: string;
  locale?: SupportedLocale;
}) => {
  const { name, email, plan, features, dashboardUrl, locale = 'en' } = params;
  const t = getEmailTranslations(locale).planUpgrade;

  try {
    const sent = await sendEmail({
      to: email,
      subject: t.subject(PLAN_LABELS[plan]),
      react: PlanUpgradeEmail({
        name,
        plan,
        features,
        dashboardUrl,
        locale,
      }),
    });

    if (!sent) {
      console.error('[plan-upgrade-email] Failed to send');
      return { success: false };
    }

    console.info('[plan-upgrade-email] Sent to', email);
    return { success: true };
  } catch (error) {
    console.error('[plan-upgrade-email] Error:', error);
    return { success: false };
  }
};
