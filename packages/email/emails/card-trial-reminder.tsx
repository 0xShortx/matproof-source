import {
  Body,
  Button,
  Container,
  Font,
  Heading,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Tailwind,
  Text,
} from '@react-email/components';
import { Footer } from '../components/footer';

/**
 * Card-upfront trial reminder (plans/2026-10-28_self-onboarding-plan.md,
 * Decisions §3). Sent 3 days and 1 day before the first charge. Must state
 * the amount, the date and a 1-click way to cancel. EN + DE; other locales
 * fall back to EN.
 */

export type CardTrialReminderLocale = 'en' | 'de';

const COPY = {
  en: {
    subject: (days: number, amount: string, date: string) =>
      days <= 1
        ? `Tomorrow we charge ${amount} for Matproof`
        : `Your Matproof trial ends on ${date}: we charge ${amount} then`,
    preview: (amount: string, date: string) => `On ${date} we charge ${amount}. Cancel in 1 click.`,
    heading: (name: string) => `Hi ${name}, a heads-up before we charge you`,
    body: (plan: string, date: string, amount: string, interval: string) =>
      `Your free trial of Matproof ${plan} ends on ${date}. On that day we charge ${amount} ${interval} to the card you added. You do not need to do anything to keep going.`,
    cancel: 'Do not want to continue? Cancel in 1 click before that date and you pay nothing.',
    cancelButton: 'Manage or cancel',
    dashboard: 'Open Matproof',
    help: 'Questions about billing? Reply to this email or write to',
    signoff: 'Malte, Matproof',
    perMonth: 'per month',
    perYear: 'per year',
  },
  de: {
    subject: (days: number, amount: string, date: string) =>
      days <= 1
        ? `Morgen buchen wir ${amount} für Matproof ab`
        : `Ihre Matproof-Testphase endet am ${date}: dann buchen wir ${amount} ab`,
    preview: (amount: string, date: string) =>
      `Am ${date} buchen wir ${amount} ab. Kündigung mit 1 Klick.`,
    heading: (name: string) => `Hallo ${name}, ein Hinweis vor der ersten Abbuchung`,
    body: (plan: string, date: string, amount: string, interval: string) =>
      `Ihre kostenlose Testphase von Matproof ${plan} endet am ${date}. An diesem Tag buchen wir ${amount} ${interval} von der hinterlegten Karte ab. Sie müssen nichts tun, um weiterzumachen.`,
    cancel:
      'Sie möchten nicht weitermachen? Kündigen Sie vor diesem Datum mit 1 Klick, dann zahlen Sie nichts.',
    cancelButton: 'Verwalten oder kündigen',
    dashboard: 'Matproof öffnen',
    help: 'Fragen zur Abrechnung? Antworten Sie auf diese E-Mail oder schreiben Sie an',
    signoff: 'Malte, Matproof',
    perMonth: 'pro Monat',
    perYear: 'pro Jahr',
  },
} as const;

export const cardTrialReminderCopy = COPY;

export interface CardTrialReminderProps {
  name: string;
  daysLeft: number;
  planName: string;
  /** Formatted, e.g. "€290" or "€2,900". */
  amount: string;
  interval: 'monthly' | 'yearly';
  /** Formatted charge date, e.g. "12 November 2026". */
  chargeDate: string;
  manageUrl: string;
  dashboardUrl: string;
  locale?: CardTrialReminderLocale;
}

export const CardTrialReminderEmail = ({
  name = 'there',
  daysLeft = 3,
  planName = 'Starter',
  amount = '€290',
  interval = 'monthly',
  chargeDate = '12 November 2026',
  manageUrl = 'https://app.matproof.com',
  dashboardUrl = 'https://app.matproof.com',
  locale = 'en',
}: CardTrialReminderProps) => {
  const t = COPY[locale] ?? COPY.en;
  const per = interval === 'yearly' ? t.perYear : t.perMonth;

  return (
    <Html>
      <Tailwind>
        <head>
          <Font
            fontFamily="Geist"
            fallbackFontFamily="Helvetica"
            webFont={{
              url: 'https://app.matproof.com/fonts/geist/geist-sans-latin-400-normal.woff2',
              format: 'woff2',
            }}
            fontWeight={400}
            fontStyle="normal"
          />
        </head>

        <Preview>{t.preview(amount, chargeDate)}</Preview>

        <Body className="mx-auto my-auto bg-[#fff] font-sans">
          <Container
            className="mx-auto my-[40px] max-w-[600px] border-transparent p-[20px] md:border-[#E8E7E1]"
            style={{ borderStyle: 'solid', borderWidth: 1 }}
          >
            <Section className="mt-[32px]">
              <table cellPadding="0" cellSpacing="0" role="presentation" style={{ margin: '0 auto' }}>
                <tr>
                  <td style={{ verticalAlign: 'middle', paddingRight: '10px' }}>
                    <Img src="https://matproof.com/logo.png" width="36" height="36" alt="Matproof" />
                  </td>
                  <td
                    style={{ verticalAlign: 'middle', fontSize: '22px', fontWeight: 600, color: '#006644' }}
                  >
                    Matproof
                  </td>
                </tr>
              </table>
            </Section>

            <Heading className="mx-0 my-[30px] p-0 text-center text-[24px] font-normal text-[#121212]">
              {t.heading(name)}
            </Heading>

            <Text className="text-[14px] leading-[24px] text-[#121212]">
              {t.body(planName, chargeDate, amount, per)}
            </Text>

            <Section
              className="my-[16px] rounded-[8px] p-[20px]"
              style={{ backgroundColor: '#f4f9f7' }}
            >
              <Text className="m-0 text-[16px] font-medium text-[#006644]">
                {chargeDate}: {amount} {per}
              </Text>
            </Section>

            <Text className="text-[14px] leading-[24px] text-[#121212]">{t.cancel}</Text>

            <Section className="mt-[24px] mb-[24px] text-center">
              <Button
                className="rounded-[6px] bg-[#006644] px-[24px] py-[12px] text-center text-[14px] font-medium text-white no-underline"
                href={manageUrl}
              >
                {t.cancelButton}
              </Button>
            </Section>

            <Text className="text-center text-[14px] leading-[24px]">
              <Link href={dashboardUrl} className="text-[#006644] underline">
                {t.dashboard}
              </Link>
            </Text>

            <Text className="text-[14px] leading-[24px] text-[#121212]">
              {t.help}{' '}
              <Link href="mailto:malte@matproof.com" className="text-[#006644] underline">
                malte@matproof.com
              </Link>
            </Text>

            <Text className="text-[14px] leading-[24px] text-[#121212]">{t.signoff}</Text>

            <Hr className="my-[24px]" />

            <Footer />
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
};

export default CardTrialReminderEmail;
