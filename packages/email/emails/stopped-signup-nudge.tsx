import { Body, Container, Html, Link, Preview, Tailwind, Text } from '@react-email/components';
import { Footer } from '../components/footer';

/**
 * One personal note to someone who entered their email on matproof.com to
 * start a trial but did not finish (trigger: stopped-signup-nudge). Plain
 * text look on purpose: it is from Malte, not a newsletter. No tracking
 * pixel, no click redirects.
 *
 *  - `no-account`: never finished the sign-in. Link back to the trial start.
 *  - `no-card`: has an account but no plan/card yet. Link to the plan page.
 */

export type StoppedSignupVariant = 'no-account' | 'no-card';
export type StoppedSignupLocale = 'en' | 'de';

const COPY = {
  en: {
    'no-account': {
      subject: 'your Matproof trial',
      preview: 'here is the link again',
      body: "you started a Matproof trial on our site but didn't get to the end, so here is the link again:",
      cta: 'Continue my trial',
    },
    'no-card': {
      subject: 'your Matproof setup',
      preview: 'here is the link back to your plan',
      body: "you set up Matproof but didn't pick a plan yet, so here is the link back to it:",
      cta: 'Pick my plan',
    },
    hi: 'Hi,',
    demo: "if you'd rather look around first without a card, the demo sandbox is here:",
    question: 'was something unclear on the way, or was it just a busy day?',
    footer: 'You get this once because you entered this address on matproof.com.',
    unsubscribe: 'Unsubscribe',
  },
  de: {
    'no-account': {
      subject: 'Ihr Matproof-Test',
      preview: 'hier ist der Link noch einmal',
      body: 'Sie haben auf unserer Seite einen Matproof-Test gestartet, aber nicht abgeschlossen. Hier ist der Link noch einmal:',
      cta: 'Test fortsetzen',
    },
    'no-card': {
      subject: 'Ihre Matproof-Einrichtung',
      preview: 'hier ist der Link zu Ihrem Plan',
      body: 'Sie haben Matproof eingerichtet, aber noch keinen Plan gewählt. Hier ist der Link dorthin:',
      cta: 'Plan wählen',
    },
    hi: 'Hallo,',
    demo: 'Wenn Sie sich lieber erst ohne Karte umsehen möchten, ist der Demo-Workspace hier:',
    question: 'War unterwegs etwas unklar, oder war es einfach ein voller Tag?',
    footer: 'Sie erhalten diese Nachricht einmalig, weil Sie diese Adresse auf matproof.com eingegeben haben.',
    unsubscribe: 'Abmelden',
  },
} as const;

export const stoppedSignupCopy = COPY;

/** Lead locale from the website; only German has its own copy so far. */
export function stoppedSignupLocale(raw: unknown): StoppedSignupLocale {
  return raw === 'de' ? 'de' : 'en';
}

export interface StoppedSignupNudgeProps {
  variant: StoppedSignupVariant;
  locale?: StoppedSignupLocale;
  continueUrl: string;
  demoUrl: string;
  unsubscribeUrl: string;
}

export const StoppedSignupNudgeEmail = ({
  variant = 'no-account',
  locale = 'en',
  continueUrl = 'https://app.matproof.com/auth?product=compliance',
  demoUrl = 'https://matproof.com/demo',
  unsubscribeUrl = 'https://api.matproof.com/v1/email/unsubscribe/lead',
}: StoppedSignupNudgeProps) => {
  const l = COPY[locale] ?? COPY.en;
  const t = l[variant] ?? l['no-account'];

  return (
    <Html>
      <Tailwind>
        <Preview>{t.preview}</Preview>
        <Body className="bg-[#fff] font-sans">
          <Container className="max-w-[560px] p-[20px]">
            <Text className="text-[14px] leading-[22px] text-[#121212]">{l.hi}</Text>
            <Text className="text-[14px] leading-[22px] text-[#121212]">
              {t.body}{' '}
              <Link href={continueUrl} className="text-[#006644] underline">
                {t.cta}
              </Link>
            </Text>
            <Text className="text-[14px] leading-[22px] text-[#121212]">
              {l.demo}{' '}
              <Link href={demoUrl} className="text-[#006644] underline">
                {demoUrl.replace(/^https:\/\//, '')}
              </Link>
            </Text>
            <Text className="text-[14px] leading-[22px] text-[#121212]">
              {l.question}
            </Text>
            <Text className="text-[14px] leading-[22px] text-[#121212]">Malte</Text>
            <Footer />
            <Text className="text-xs text-[#B8B8B8]">
              {l.footer}{' '}
              <Link href={unsubscribeUrl} className="text-[#B8B8B8] underline">
                {l.unsubscribe}
              </Link>
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
};

export default StoppedSignupNudgeEmail;
