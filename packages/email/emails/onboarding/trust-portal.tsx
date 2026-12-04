import { activationEmailCopy, activationLocale } from '../../translations-behaviour';
import { FounderNote } from './founder-note';

/** 1 hour after onboarding: nothing connected, trust portal not turned on. */
export interface TrustPortalEmailProps {
  name: string;
  organizationName: string;
  trustUrl: string;
  locale?: string;
}

export const TrustPortalEmail = ({
  name = 'there',
  organizationName = 'Acme',
  trustUrl = 'https://app.matproof.com',
  locale = 'en',
}: TrustPortalEmailProps) => {
  const t = activationEmailCopy[activationLocale(locale)];
  const c = t.trust;
  return (
    <FounderNote
      preview={c.preview}
      greeting={c.greeting(name)}
      paragraphs={[c.body(organizationName)]}
      link={{ label: c.linkLabel, url: trustUrl }}
      question={c.question}
      signoff={t.signoff}
    />
  );
};

export default TrustPortalEmail;
