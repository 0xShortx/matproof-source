import { Body, Container, Head, Html, Preview, Text } from '@react-email/components';

/** Internal mail to support@ from the in-app "Ask a human" form. */
export interface SupportRequestEmailProps {
  question: string;
  userEmail: string;
  userName?: string | null;
  organizationId: string;
  organizationName?: string | null;
  pageUrl?: string | null;
  onboardingState?: string | null;
}

const row = { fontSize: '13px', lineHeight: '20px', color: '#374151', margin: '0 0 4px 0' };

export const SupportRequestEmail = ({
  question = 'How do I connect Google Workspace?',
  userEmail = 'user@example.com',
  userName = null,
  organizationId = 'org_123',
  organizationName = null,
  pageUrl = null,
  onboardingState = null,
}: SupportRequestEmailProps) => (
  <Html>
    <Head />
    <Preview>{question.slice(0, 80)}</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Helvetica, Arial, sans-serif' }}>
      <Container style={{ maxWidth: '600px', margin: '0 auto', padding: '24px 16px' }}>
        <Text style={{ fontSize: '15px', lineHeight: '24px', color: '#121212', whiteSpace: 'pre-wrap' }}>
          {question}
        </Text>
        <Text style={row}>From: {userName ? `${userName} <${userEmail}>` : userEmail}</Text>
        <Text style={row}>
          Org: {organizationName ? `${organizationName} (${organizationId})` : organizationId}
        </Text>
        {pageUrl && <Text style={row}>Page: {pageUrl}</Text>}
        {onboardingState && <Text style={row}>Setup: {onboardingState}</Text>}
        <Text style={{ ...row, color: '#9ca3af', marginTop: '16px' }}>
          Sent from the in-app help panel. Reply goes to the user. Promise: answer in 1 business day.
        </Text>
      </Container>
    </Body>
  </Html>
);

export default SupportRequestEmail;
