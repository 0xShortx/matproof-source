import {
  Body,
  Button,
  Container,
  Heading,
  Hr,
  Html,
  Img,
  Preview,
  Section,
  Tailwind,
  Text,
} from '@react-email/components';
import { Footer } from '../components/footer';
import { getEmailTranslations, type SupportedLocale } from '../translations';

interface Props {
  name: string;
  organizationName: string;
  daysLeft: number;
  scheduledForText: string;
  keepUrl: string;
  locale?: SupportedLocale;
}

export const ClosureScheduledEmail = ({
  name = 'there',
  organizationName = 'Your Company',
  daysLeft = 30,
  scheduledForText = '',
  keepUrl = 'https://app.matproof.com',
  locale = 'en',
}: Props) => {
  const t = getEmailTranslations(locale).closureScheduled;

  return (
    <Html>
      <Tailwind>
        <Preview>{t.preview(organizationName)}</Preview>
        <Body className="mx-auto my-auto bg-[#fff] font-sans">
          <Container
            className="mx-auto my-[40px] max-w-[600px] p-[20px]"
            style={{ borderStyle: 'solid', borderWidth: 1, borderColor: '#E8E7E1' }}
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
              {t.body(organizationName, daysLeft, scheduledForText)}
            </Text>

            <Text className="text-[14px] leading-[24px] text-[#121212]">{t.changedMind}</Text>

            <Section className="mt-[32px] mb-[32px] text-center">
              <Button
                className="rounded-[6px] bg-[#006644] px-[24px] py-[12px] text-center text-[14px] font-medium text-white no-underline"
                href={keepUrl}
              >
                {t.keepButton}
              </Button>
            </Section>

            <Text className="text-[13px] leading-[22px] text-[#666]">{t.exportText}</Text>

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

export default ClosureScheduledEmail;
