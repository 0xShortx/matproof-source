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
  organizationName: string;
  plan: PlanKey;
  frameworks: string[];
  dashboardUrl: string;
  locale?: SupportedLocale;
}

const PLAN_LABELS: Record<PlanKey, string> = {
  free: 'Free',
  starter: 'Starter',
  professional: 'Professional',
  enterprise: 'Enterprise',
};

export const WelcomeEmail = ({
  name = 'there',
  organizationName = 'Your Company',
  plan = 'free',
  frameworks = ['DORA'],
  dashboardUrl = 'https://app.matproof.com',
  locale = 'en',
}: Props) => {
  const t = getEmailTranslations(locale).welcome;
  // Callers must pass framework names. A raw ID (frk_…) means a caller forgot
  // to resolve it, and it must never reach a customer's inbox.
  const frameworkNames = frameworks.filter((f) => f && !f.startsWith('frk_'));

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

        <Preview>{t.preview(organizationName)}</Preview>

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
              {t.orgCreated(organizationName)}
            </Text>

            {/* Plan info */}
            <Section
              className="my-[16px] rounded-[8px] p-[20px]"
              style={{ backgroundColor: '#f8faf9', border: '1px solid #e5e7eb' }}
            >
              <Text className="m-0 text-[13px] font-medium text-[#6b7280]">
                {t.yourPlan}
              </Text>
              <Text className="m-0 mt-[4px] text-[18px] font-semibold text-[#006644]">
                {PLAN_LABELS[plan]}
              </Text>
              {frameworkNames.length > 0 && (
                <Text className="m-0 mt-[8px] text-[13px] text-[#6b7280]">
                  {t.frameworks}: {frameworkNames.join(', ')}
                </Text>
              )}
            </Section>

            {/* Next steps */}
            <Text className="text-[14px] font-medium leading-[24px] text-[#121212]">
              {t.nextSteps}
            </Text>

            <Text className="text-[14px] leading-[24px] text-[#121212]">
              {t.step1}
            </Text>
            <Text className="text-[14px] leading-[24px] text-[#121212]">
              {t.step2}
            </Text>
            <Text className="text-[14px] leading-[24px] text-[#121212]">
              {t.step3}
            </Text>

            {plan === 'free' && (
              <Text className="text-[14px] leading-[24px] text-[#6b7280] italic">
                {t.upgradeHint}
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

            {/* Resources */}
            <Text className="text-[14px] font-medium leading-[24px] text-[#121212]">
              {t.resourcesHeading}
            </Text>
            <Text className="text-[14px] leading-[24px] text-[#121212]">
              ·{' '}
              <Link href="https://docs.matproof.com" className="text-[#006644] underline">
                {t.resourceDocs}
              </Link>
            </Text>
            <Text className="text-[14px] leading-[24px] text-[#121212]">
              ·{' '}
              <Link href="https://www.matproof.com/blog" className="text-[#006644] underline">
                {t.resourceArticles}
              </Link>
            </Text>
            <Text className="text-[14px] leading-[24px] text-[#121212]">
              ·{' '}
              <Link href="https://www.matproof.com/glossary" className="text-[#006644] underline">
                {t.resourceContact}
              </Link>
            </Text>

            {/* Demo CTA */}
            <Section
              className="my-[24px] rounded-[8px] p-[20px]"
              style={{ backgroundColor: '#f8faf9', border: '1px solid #e5e7eb' }}
            >
              <Text className="m-0 text-[14px] leading-[22px] text-[#121212]">
                {t.bookDemo}
              </Text>
              <Section className="mt-[12px]">
                <Button
                  className="rounded-[6px] px-[20px] py-[10px] text-center text-[13px] font-medium text-[#006644] no-underline"
                  style={{ border: '1px solid #006644', backgroundColor: '#ffffff' }}
                  href="https://www.matproof.com/contact"
                >
                  {t.bookDemoCta} →
                </Button>
              </Section>
            </Section>

            <Text className="text-[14px] leading-[24px] text-[#121212]">
              {t.help}
            </Text>

            <Text className="text-[14px] leading-[24px] whitespace-pre-line text-[#121212]">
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

export default WelcomeEmail;
