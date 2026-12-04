import {
  Body,
  Button,
  Container,
  Font,
  Heading,
  Html,
  Link,
  Preview,
  Section,
  Tailwind,
  Text,
} from '@react-email/components';
import { Footer } from '../components/footer';
import { Logo } from '../components/logo';

const TYPE_LABELS: Record<string, string> = {
  tier1_screening: 'Tier 1 Pre-Screening',
  vsme_basic: 'VSME Basic Module',
  full_due_diligence: 'Full Due Diligence',
  climate_specific: 'Climate & GHG Deep Dive',
};

interface Props {
  supplierEmail?: string;
  organizationName: string;
  questionnaireType: string;
  reportingYear: number;
  portalUrl: string;
  dueDate?: string;
}

export const CsrdQuestionnaireInvitationEmail = ({
  supplierEmail,
  organizationName,
  questionnaireType,
  reportingYear,
  portalUrl,
  dueDate,
}: Props) => {
  const typeLabel = TYPE_LABELS[questionnaireType] ?? questionnaireType;

  return (
    <Html>
      <Tailwind>
        <head>
          <Font
            fontFamily="Geist"
            fallbackFontFamily="Helvetica"
            fontWeight={400}
            fontStyle="normal"
          />
          <Font
            fontFamily="Geist"
            fallbackFontFamily="Helvetica"
            fontWeight={500}
            fontStyle="normal"
          />
        </head>
        <Preview>
          {organizationName} has requested your ESG data for {String(reportingYear)}
        </Preview>

        <Body className="mx-auto my-auto bg-[#fff] font-sans">
          <Container
            className="mx-auto my-[40px] max-w-[600px] border-transparent p-[20px] md:border-[#E8E7E1]"
            style={{ borderStyle: 'solid', borderWidth: 1 }}
          >
            <Logo />
            <Heading className="mx-0 my-[30px] p-0 text-center text-[24px] font-normal text-[#121212]">
              ESG Questionnaire Request
            </Heading>

            <Text className="text-[14px] leading-[24px] text-[#121212]">
              <strong>{organizationName}</strong> is collecting ESG data from its suppliers
              to fulfil its reporting obligations under the EU Corporate Sustainability
              Reporting Directive (CSRD).
            </Text>

            <Text className="text-[14px] leading-[24px] text-[#121212]">
              You have been selected to complete the <strong>{typeLabel}</strong> questionnaire
              for the <strong>{String(reportingYear)}</strong> reporting year.
            </Text>

            {dueDate && (
              <Section
                className="mt-[16px] mb-[16px] rounded-[3px] p-[15px]"
                style={{ backgroundColor: '#fff4e6', borderLeft: '4px solid #f59e0b' }}
              >
                <Text className="m-0 text-[14px] text-[#121212]">
                  <strong>Deadline:</strong> Please submit your responses by{' '}
                  <strong>{dueDate}</strong>.
                </Text>
              </Section>
            )}

            <Section className="mt-[32px] mb-[32px] text-center">
              <Button
                className="rounded-[3px] bg-[#121212] px-[24px] py-[12px] text-center text-[14px] font-semibold text-white no-underline"
                href={portalUrl}
              >
                Fill in Questionnaire
              </Button>
            </Section>

            <Text className="text-[14px] leading-[24px] text-[#707070]">
              Or copy and paste this link into your browser:{' '}
              <Link href={portalUrl} className="text-[#707070] underline break-all">
                {portalUrl}
              </Link>
            </Text>

            <Section
              className="mt-[24px] mb-[20px] rounded-[3px] p-[15px]"
              style={{ backgroundColor: '#f8f9fa' }}
            >
              <Text className="m-0 text-[12px] leading-[20px] text-[#666666]">
                <strong>Why am I receiving this?</strong>
                <br />
                {organizationName} is required by EU law (CSRD/ESRS) to collect sustainability
                data from its supply chain. Your responses will be used for internal ESG
                reporting purposes only. Your link is unique and secure — do not share it.
              </Text>
            </Section>

            {supplierEmail && (
              <Text className="text-[12px] leading-[24px] text-[#666666]">
                This email was sent to <span className="text-[#121212]">{supplierEmail}</span>.
              </Text>
            )}

            <br />
            <Footer />
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
};

export default CsrdQuestionnaireInvitationEmail;
