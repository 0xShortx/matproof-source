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
import { getEmailTranslations, type SupportedLocale } from '../translations';

type PlanKey = 'free' | 'starter' | 'professional' | 'enterprise';

const PLAN_LABELS: Record<PlanKey, string> = {
  free: 'Free',
  starter: 'Starter',
  professional: 'Professional',
  enterprise: 'Enterprise',
};

interface Props {
  name: string;
  daysLeft: number;
  plan: PlanKey;
  frameworkNames: string[];
  controlCount: number;
  taskCount: number;
  policyCount: number;
  dashboardUrl: string;
  locale?: SupportedLocale;
}

export const TrialReminderEmail = ({
  name = 'there',
  daysLeft = 3,
  plan = 'starter',
  frameworkNames = ['DORA', 'NIS2'],
  controlCount = 0,
  taskCount = 0,
  policyCount = 0,
  dashboardUrl = 'https://app.matproof.com',
  locale = 'en',
}: Props) => {
  const t = getEmailTranslations(locale).trialReminder;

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
          <Font
            fontFamily="Geist"
            fallbackFontFamily="Helvetica"
            webFont={{
              url: 'https://app.matproof.com/fonts/geist/geist-sans-latin-500-normal.woff2',
              format: 'woff2',
            }}
            fontWeight={500}
            fontStyle="normal"
          />
        </head>

        <Preview>{t.preview(daysLeft)}</Preview>

        <Body className="mx-auto my-auto bg-[#fff] font-sans">
          <Container
            className="mx-auto my-[40px] max-w-[600px] border-transparent p-[20px] md:border-[#E8E7E1]"
            style={{ borderStyle: 'solid', borderWidth: 1 }}
          >
            {/* Logo */}
            <Section className="mt-[32px]">
              <table cellPadding="0" cellSpacing="0" role="presentation" style={{ margin: '0 auto' }}>
                <tr>
                  <td style={{ verticalAlign: 'middle', paddingRight: '10px' }}>
                    <Img
                      src="https://matproof.com/logo.png"
                      width="36"
                      height="36"
                      alt="Matproof"
                    />
                  </td>
                  <td style={{ verticalAlign: 'middle', fontSize: '22px', fontWeight: 600, color: '#006644' }}>
                    Matproof
                  </td>
                </tr>
              </table>
            </Section>

            <Heading className="mx-0 my-[30px] p-0 text-center text-[24px] font-normal text-[#121212]">
              {t.heading(name, daysLeft)}
            </Heading>

            <Text className="text-[14px] leading-[24px] text-[#121212]">
              {t.message(daysLeft, PLAN_LABELS[plan])}
            </Text>

            {/* Value recap */}
            {(controlCount > 0 || taskCount > 0 || policyCount > 0) && (
              <Section
                className="my-[16px] rounded-[8px] p-[20px]"
                style={{ backgroundColor: '#f4f9f7' }}
              >
                <Text className="m-0 text-[14px] font-medium text-[#006644]">
                  {t.setupSoFar}
                </Text>
                {frameworkNames.length > 0 && (
                  <Text className="m-0 py-[2px] text-[14px] leading-[24px] text-[#121212]">
                    &#10003; {t.frameworks(frameworkNames.length)}
                  </Text>
                )}
                {controlCount > 0 && (
                  <Text className="m-0 py-[2px] text-[14px] leading-[24px] text-[#121212]">
                    &#10003; {t.controls(controlCount)}
                  </Text>
                )}
                {taskCount > 0 && (
                  <Text className="m-0 py-[2px] text-[14px] leading-[24px] text-[#121212]">
                    &#10003; {t.tasks(taskCount)}
                  </Text>
                )}
                {policyCount > 0 && (
                  <Text className="m-0 py-[2px] text-[14px] leading-[24px] text-[#121212]">
                    &#10003; {t.policies(policyCount)}
                  </Text>
                )}
              </Section>
            )}

            {daysLeft <= 1 && (
              <Text className="text-[14px] leading-[24px] text-[#121212]">
                {t.chargeNotice(PLAN_LABELS[plan])}
              </Text>
            )}

            <Section className="mt-[32px] mb-[32px] text-center">
              <Button
                className="rounded-[6px] bg-[#006644] px-[24px] py-[12px] text-center text-[14px] font-medium text-white no-underline"
                href={dashboardUrl}
              >
                {t.button}
              </Button>
            </Section>

            <Text className="text-[14px] leading-[24px] text-[#121212]">
              {t.help}{' '}
              <Link href="mailto:malte@matproof.com" className="text-[#006644] underline">
                malte@matproof.com
              </Link>
            </Text>

            <Text className="text-[14px] leading-[24px] text-[#121212]">
              {t.signoff}
            </Text>

            <Hr className="my-[24px]" />

            <Footer />
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
};

export default TrialReminderEmail;
