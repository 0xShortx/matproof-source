import {
  Body,
  Button,
  Container,
  Font,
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

interface ClassificationItem {
  label: string;
  result: string;
  confidence: string;
}

interface Props {
  name: string;
  organizationName: string;
  classifications: ClassificationItem[];
  dashboardUrl: string;
}

export const AiClassificationCompleteEmail = ({
  name = 'there',
  organizationName = 'Your Company',
  classifications = [
    { label: 'NIS2 Entity Classification', result: 'Essential Entity', confidence: '92%' },
    { label: 'GDPR DPIA', result: 'DPIA Required - High Risk', confidence: '87%' },
  ],
  dashboardUrl = 'https://app.matproof.com',
}: Props) => {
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

        <Preview>AI compliance analysis complete for {organizationName}</Preview>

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
              AI Analysis Complete
            </Heading>

            <Text className="text-[14px] leading-[24px] text-[#121212]">
              Hi {name},
            </Text>

            <Text className="text-[14px] leading-[24px] text-[#121212]">
              Matproof has completed the AI-powered compliance analysis for <strong>{organizationName}</strong>. Here are the results:
            </Text>

            {/* Classification results */}
            {classifications.map((item) => (
              <Section
                key={item.label}
                className="my-[8px] rounded-[8px] p-[16px]"
                style={{ backgroundColor: '#f8faf9', border: '1px solid #e5e7eb' }}
              >
                <Text className="m-0 text-[12px] font-medium text-[#6b7280]">
                  {item.label}
                </Text>
                <Text className="m-0 mt-[4px] text-[16px] font-semibold text-[#006644]">
                  {item.result}
                </Text>
                <Text className="m-0 mt-[2px] text-[12px] text-[#6b7280]">
                  Confidence: {item.confidence}
                </Text>
              </Section>
            ))}

            <Text className="mt-[16px] text-[14px] leading-[24px] text-[#6b7280]">
              These are AI-generated suggestions for your review. Please verify the results and adjust the classifications in your dashboard if needed.
            </Text>

            <Section className="mt-[32px] mb-[32px] text-center">
              <Button
                className="rounded-[6px] bg-[#006644] px-[24px] py-[12px] text-center text-[14px] font-medium text-white no-underline"
                href={dashboardUrl}
              >
                Review in Dashboard
              </Button>
            </Section>

            <Hr className="my-[24px]" />

            <Footer />
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
};

export default AiClassificationCompleteEmail;
