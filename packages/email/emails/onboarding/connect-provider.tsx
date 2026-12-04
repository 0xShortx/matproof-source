import { behaviourEmailCopy, behaviourLocale } from '../../translations-behaviour';
import { FounderNote } from './founder-note';

export interface ConnectProviderEmailProps {
  name: string;
  organizationName: string;
  providerName: string;
  connectUrl: string;
  /** 'first' = 1 hour after onboarding, 'second' = 24 hours after. */
  attempt: 'first' | 'second';
  locale?: string;
}

export const ConnectProviderEmail = ({
  name = 'there',
  organizationName = 'Acme',
  providerName = 'Google Workspace',
  connectUrl = 'https://app.matproof.com',
  attempt = 'first',
  locale = 'en',
}: ConnectProviderEmailProps) => {
  const t = behaviourEmailCopy[behaviourLocale(locale)];
  const c = t.connect;
  return (
    <FounderNote
      preview={c.preview(providerName)}
      greeting={c.greeting(name)}
      paragraphs={[
        attempt === 'first'
          ? c.firstBody(providerName, organizationName)
          : c.secondBody(providerName, organizationName),
      ]}
      link={{ label: c.linkLabel(providerName), url: connectUrl }}
      question={attempt === 'first' ? c.firstQuestion : c.secondQuestion}
      signoff={t.signoff}
    />
  );
};

export default ConnectProviderEmail;
