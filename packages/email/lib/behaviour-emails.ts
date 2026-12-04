import { ConnectProviderEmail, type ConnectProviderEmailProps } from '../emails/onboarding/connect-provider';
import { FirstFixEmail, type FirstFixEmailProps } from '../emails/onboarding/first-fix';
import {
  FirstQuestionnaireEmail,
  type FirstQuestionnaireEmailProps,
} from '../emails/onboarding/first-questionnaire';
import { TrustPortalEmail, type TrustPortalEmailProps } from '../emails/onboarding/trust-portal';
import { UsageSummaryEmail, type UsageSummaryEmailProps } from '../emails/onboarding/usage-summary';
import { WinBackEmail, type WinBackEmailProps } from '../emails/onboarding/win-back';
import {
  activationEmailCopy,
  activationLocale,
  behaviourEmailCopy,
  behaviourLocale,
} from '../translations-behaviour';
import { sendEmail } from './resend';

/**
 * Behaviour-triggered onboarding emails, sent by the
 * `onboarding-email-schedule` Trigger.dev task. Replies go to Malte.
 */
const REPLY_TO = 'malte@matproof.com';

type Result = { success: boolean };

async function send(tag: string, to: string, subject: string, react: React.ReactNode): Promise<Result> {
  try {
    const sent = await sendEmail({ to, subject, react, replyTo: REPLY_TO });
    if (!sent) return { success: false };
    console.info(`[behaviour-email:${tag}] sent`);
    return { success: true };
  } catch (error) {
    console.error(`[behaviour-email:${tag}] error`, error);
    return { success: false };
  }
}

export const sendConnectProviderEmail = (params: ConnectProviderEmailProps & { email: string }) => {
  const t = behaviourEmailCopy[behaviourLocale(params.locale)].connect;
  return send(
    `connect-${params.attempt}`,
    params.email,
    t.subject(params.providerName),
    ConnectProviderEmail(params),
  );
};

export const sendTrustPortalEmail = (params: TrustPortalEmailProps & { email: string }) => {
  const t = activationEmailCopy[activationLocale(params.locale)].trust;
  return send('trust-portal', params.email, t.subject, TrustPortalEmail(params));
};

export const sendFirstQuestionnaireEmail = (params: FirstQuestionnaireEmailProps & { email: string }) => {
  const t = activationEmailCopy[activationLocale(params.locale)].questionnaire;
  return send('first-questionnaire', params.email, t.subject, FirstQuestionnaireEmail(params));
};

export const sendFirstFixEmail = (params: FirstFixEmailProps & { email: string }) => {
  const t = behaviourEmailCopy[behaviourLocale(params.locale)].firstFix;
  return send('first-fix', params.email, t.subject(params.failingCount), FirstFixEmail(params));
};

export const sendUsageSummaryEmail = (params: UsageSummaryEmailProps & { email: string }) => {
  const t = behaviourEmailCopy[behaviourLocale(params.locale)].summary;
  return send(
    'usage-summary',
    params.email,
    t.subject(params.organizationName, params.passingCount, params.failingCount),
    UsageSummaryEmail(params),
  );
};

export const sendWinBackEmail = (params: WinBackEmailProps & { email: string }) => {
  const t = behaviourEmailCopy[behaviourLocale(params.locale)].winBack;
  const subject = params.stage === 60 ? t.subject60(params.organizationName) : t.subject30(params.name);
  return send(`win-back-${params.stage}`, params.email, subject, WinBackEmail(params));
};
