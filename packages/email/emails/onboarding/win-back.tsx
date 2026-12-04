import { behaviourEmailCopy, behaviourLocale } from '../../translations-behaviour';
import { FounderNote } from './founder-note';

export interface WinBackEmailProps {
  name: string;
  organizationName: string;
  policyCount: number;
  controlCount: number;
  /** Days since the trial ended: 30 or 60. */
  stage: 30 | 60;
  workspaceUrl: string;
  locale?: string;
}

export const WinBackEmail = ({
  name = 'there',
  organizationName = 'Acme',
  policyCount = 38,
  controlCount = 120,
  stage = 30,
  workspaceUrl = 'https://app.matproof.com',
  locale = 'en',
}: WinBackEmailProps) => {
  const t = behaviourEmailCopy[behaviourLocale(locale)];
  const c = t.winBack;
  const used = policyCount > 0 || controlCount > 0;

  if (stage === 60) {
    return (
      <FounderNote
        preview={c.preview}
        greeting={c.greeting(name)}
        paragraphs={[
          used
            ? c.body60(policyCount, controlCount, organizationName)
            : c.body60NoUsage(organizationName),
        ]}
        question={c.question60}
        signoff={t.signoff}
      />
    );
  }

  return (
    <FounderNote
      preview={c.preview}
      greeting={c.greeting(name)}
      paragraphs={[
        used ? c.opener(policyCount, controlCount, organizationName) : c.openerNoUsage(organizationName),
        c.stillThere,
      ]}
      link={{ label: c.linkLabel, url: workspaceUrl }}
      question={c.question30}
      signoff={t.signoff}
    />
  );
};

export default WinBackEmail;
