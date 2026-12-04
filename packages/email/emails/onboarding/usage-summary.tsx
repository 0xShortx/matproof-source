import { behaviourEmailCopy, behaviourLocale } from '../../translations-behaviour';
import { FounderNote } from './founder-note';

export interface UsageSummaryEmailProps {
  name: string;
  organizationName: string;
  connectedNames: string[];
  passingCount: number;
  failingCount: number;
  publishedPolicies: number;
  totalPolicies: number;
  dashboardUrl: string;
  locale?: string;
}

export const UsageSummaryEmail = ({
  name = 'there',
  organizationName = 'Acme',
  connectedNames = ['Google Workspace', 'GitHub'],
  passingCount = 12,
  failingCount = 3,
  publishedPolicies = 4,
  totalPolicies = 38,
  dashboardUrl = 'https://app.matproof.com',
  locale = 'en',
}: UsageSummaryEmailProps) => {
  const t = behaviourEmailCopy[behaviourLocale(locale)];
  const c = t.summary;
  const list = [c.connected(connectedNames)];
  if (connectedNames.length > 0) {
    list.push(c.passing(passingCount), c.failing(failingCount));
  }
  if (totalPolicies > 0) list.push(c.policies(publishedPolicies, totalPolicies));
  return (
    <FounderNote
      preview={c.preview}
      greeting={c.greeting(name)}
      paragraphs={[c.intro(organizationName)]}
      list={list}
      link={{ label: c.linkLabel, url: dashboardUrl }}
      question={connectedNames.length > 0 ? c.question : c.questionNothingConnected}
      signoff={t.signoff}
    />
  );
};

export default UsageSummaryEmail;
