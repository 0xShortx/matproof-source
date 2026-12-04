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

interface Props {
  name: string;
  plan: PlanKey;
  features: string[];
  dashboardUrl: string;
  locale?: SupportedLocale;
}

const PLAN_LABELS: Record<PlanKey, string> = {
  free: 'Free',
  starter: 'Starter',
  professional: 'Professional',
  enterprise: 'Enterprise',
};

export const PlanUpgradeEmail = ({
  name = 'there',
  plan = 'starter',
  features = [],
  dashboardUrl = 'https://app.matproof.com',
  locale = 'en',
}: Props) => {
  const t = getEmailTranslations(locale).planUpgrade;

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

        <Preview>{t.preview(PLAN_LABELS[plan])}</Preview>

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
              {t.heading(name)}
            </Heading>

            <Text className="text-[14px] leading-[24px] text-[#121212]">
              {t.upgraded(PLAN_LABELS[plan])}
            </Text>

            {/* New plan badge */}
            <Section
              className="my-[16px] rounded-[8px] p-[20px] text-center"
              style={{ backgroundColor: '#006644' }}
            >
              <Text className="m-0 text-[14px] text-[#a7d5c5]">
                {t.unlocked}
              </Text>
              <Text className="m-0 mt-[4px] text-[24px] font-semibold text-white">
                {PLAN_LABELS[plan]}
              </Text>
            </Section>

            {/* Features list */}
            {features.length > 0 && (
              <Section className="my-[16px]">
                {features.map((feature, i) => (
                  <Text key={i} className="m-0 py-[4px] text-[14px] leading-[24px] text-[#121212]">
                    &#10003; {feature}
                  </Text>
                ))}
              </Section>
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

export default PlanUpgradeEmail;
