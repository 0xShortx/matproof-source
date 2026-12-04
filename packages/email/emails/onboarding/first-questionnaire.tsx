import { activationEmailCopy, activationLocale } from '../../translations-behaviour';
import { FounderNote } from './founder-note';

/** 24 hours after onboarding: nothing connected, no questionnaire answered. */
export interface FirstQuestionnaireEmailProps {
  name: string;
  organizationName: string;
  questionnaireUrl: string;
  locale?: string;
}

export const FirstQuestionnaireEmail = ({
  name = 'there',
  organizationName = 'Acme',
  questionnaireUrl = 'https://app.matproof.com',
  locale = 'en',
}: FirstQuestionnaireEmailProps) => {
  const t = activationEmailCopy[activationLocale(locale)];
  const c = t.questionnaire;
  return (
    <FounderNote
      preview={c.preview}
      greeting={c.greeting(name)}
      paragraphs={[c.body(organizationName), c.sample]}
      link={{ label: c.linkLabel, url: questionnaireUrl }}
      question={c.question}
      signoff={t.signoff}
    />
  );
};

export default FirstQuestionnaireEmail;
