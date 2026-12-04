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
  reactivateUrl: string;
  reason?: 'customer' | 'payment_failed';
  locale?: SupportedLocale;
}

export const SubscriptionDeletedEmail = ({
  name = 'there',
  organizationName = 'Your Company',
  reactivateUrl = 'https://app.matproof.com',
  reason = 'customer',
  locale = 'en',
}: Props) => {
  const t = getEmailTranslations(locale).subscriptionDeleted;
  const body = reason === 'payment_failed' ? t.bodyPaymentFailed(organizationName) : t.bodyCustomer(organizationName);

  return (
    <Html>
      <Tailwind>
        <Preview>{t.preview}</Preview>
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

            <Text className="text-[14px] leading-[24px] text-[#121212]">{body}</Text>

            <Section className="mt-[32px] mb-[32px] text-center">
              <Button
                className="rounded-[6px] bg-[#006644] px-[24px] py-[12px] text-center text-[14px] font-medium text-white no-underline"
                href={reactivateUrl}
              >
                {t.cta}
              </Button>
            </Section>

            <Text className="text-[14px] leading-[24px] text-[#121212]">{t.invitation}</Text>
            <Text className="text-[14px] leading-[24px] text-[#121212]">{t.helpText}</Text>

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

export default SubscriptionDeletedEmail;
