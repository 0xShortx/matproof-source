import { Body, Container, Head, Html, Link, Preview, Section, Text } from '@react-email/components';

/**
 * Plain layout for the behaviour emails. It looks like a note Malte typed, not
 * a newsletter: no logo, no button, no tracking parameters on links. The
 * footer only carries the legal sender line.
 */
export interface FounderNoteProps {
  preview: string;
  greeting: string;
  paragraphs: string[];
  list?: string[];
  link?: { label: string; url: string };
  afterLink?: string;
  question: string;
  signoff: string;
}

const text = {
  fontSize: '15px',
  lineHeight: '24px',
  color: '#121212',
  margin: '0 0 16px 0',
};

export const FounderNote = ({
  preview,
  greeting,
  paragraphs,
  list,
  link,
  afterLink,
  question,
  signoff,
}: FounderNoteProps) => (
  <Html>
    <Head />
    <Preview>{preview}</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Helvetica, Arial, sans-serif' }}>
      <Container style={{ maxWidth: '560px', margin: '0 auto', padding: '24px 16px' }}>
        <Text style={text}>{greeting}</Text>
        {paragraphs.map((p) => (
          <Text key={p} style={text}>
            {p}
          </Text>
        ))}
        {list && list.length > 0 && (
          <Section style={{ margin: '0 0 16px 0' }}>
            {list.map((item) => (
              <Text key={item} style={{ ...text, margin: '0 0 4px 0' }}>
                - {item}
              </Text>
            ))}
          </Section>
        )}
        {link && (
          <Text style={text}>
            <Link href={link.url} style={{ color: '#006644', textDecoration: 'underline' }}>
              {link.label}
            </Link>
          </Text>
        )}
        {afterLink && <Text style={text}>{afterLink}</Text>}
        <Text style={text}>{question}</Text>
        <Text style={text}>{signoff}</Text>
        <Text style={{ fontSize: '12px', lineHeight: '18px', color: '#9ca3af', marginTop: '32px' }}>
          Matproof by Vantar Group LLC | 30 N Gould St Ste N, Sheridan, WY 82801
        </Text>
      </Container>
    </Body>
  </Html>
);

export default FounderNote;
