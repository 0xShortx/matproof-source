import { behaviourEmailCopy, behaviourLocale } from '../../translations-behaviour';
import { FounderNote } from './founder-note';

export interface FirstFixEmailProps {
  name: string;
  providerName: string;
  failingCount: number;
  firstCheckName: string;
  checkUrl: string;
  locale?: string;
}

export const FirstFixEmail = ({
  name = 'there',
  providerName = 'Google Workspace',
  failingCount = 5,
  firstCheckName = '2-step verification for all users',
  checkUrl = 'https://app.matproof.com',
  locale = 'en',
}: FirstFixEmailProps) => {
  const t = behaviourEmailCopy[behaviourLocale(locale)];
  const c = t.firstFix;
  return (
    <FounderNote
      preview={c.preview}
      greeting={c.greeting(name)}
      paragraphs={[c.body(providerName, failingCount), c.firstOne(firstCheckName)]}
      link={{ label: c.linkLabel, url: checkUrl }}
      afterLink={c.after}
      question={c.question}
      signoff={t.signoff}
    />
  );
};

export default FirstFixEmail;
