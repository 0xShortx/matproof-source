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
import { Footer } from '../../components/footer';
import { getOnboardingEmailTranslations } from '../../translations-onboarding';

interface Props {
  name: string;
  organizationName: string;
  inviteUrl: string;
  locale?: string;
}

export const InviteTeamEmail = ({
  name = 'there',
  organizationName = 'Your Company',
  inviteUrl = 'https://app.matproof.com',
  locale = 'en',
}: Props) => {
  const t = getOnboardingEmailTranslations(locale).inviteTeam;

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

        <Preview>{t.preview}</Preview>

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
              {t.intro(organizationName)}
            </Text>

            <Section
              className="my-[16px] rounded-[8px] p-[20px]"
              style={{ backgroundColor: '#f8faf9', border: '1px solid #e5e7eb' }}
            >
              <Text className="m-0 mb-[8px] text-[14px] leading-[22px] text-[#121212]">
                - {t.reason1}
              </Text>
              <Text className="m-0 mb-[8px] text-[14px] leading-[22px] text-[#121212]">
                - {t.reason2}
              </Text>
              <Text className="m-0 text-[14px] leading-[22px] text-[#121212]">
                - {t.reason3}
              </Text>
            </Section>

            <Section className="mt-[32px] mb-[32px] text-center">
              <Button
                className="rounded-[6px] bg-[#006644] px-[24px] py-[12px] text-center text-[14px] font-medium text-white no-underline"
                href={inviteUrl}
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

            <Text className="text-[14px] leading-[24px] text-[#6b7280]">{t.signoff}</Text>

            <Hr className="my-[24px]" />
            <Footer />
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
};

export default InviteTeamEmail;
