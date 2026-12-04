import {
  Body,
  Button,
  Container,
  Font,
  Heading,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Tailwind,
  Text,
} from '@react-email/components';
import { Footer } from '../components/footer';

/**
 * Follow-up for a signup who opened Stripe Checkout and did not finish it
 * (trigger: checkout-abandoned). Mail 1 about 2 hours after checkout
 * started, mail 2 after 48 hours. Repeats the checkout charge text, so the
 * reader knows nothing is charged today. Six locales, EN fallback.
 */

export type CheckoutAbandonedLocale = 'en' | 'de' | 'es' | 'fr' | 'it' | 'nl';
export type CheckoutAbandonedMail = 1 | 2;

const LOCALES: readonly CheckoutAbandonedLocale[] = ['en', 'de', 'es', 'fr', 'it', 'nl'];

export function checkoutAbandonedLocale(raw: string | null | undefined): CheckoutAbandonedLocale {
  const short = (raw ?? '').toLowerCase().slice(0, 2);
  return (LOCALES as readonly string[]).includes(short) ? (short as CheckoutAbandonedLocale) : 'en';
}

interface Copy {
  subject1: string;
  subject2: string;
  preview: string;
  /** Empty name gives a heading without a name. */
  heading1: (name: string) => string;
  heading2: (name: string) => string;
  body1: (org: string) => string;
  body2: (org: string) => string;
  charge: string;
  button: string;
  help: string;
  signoff: string;
}

const COPY: Record<CheckoutAbandonedLocale, Copy> = {
  en: {
    subject1: 'Your Matproof workspace is ready',
    subject2: 'Your Matproof workspace is still waiting',
    preview: 'One step left. €0 today, cancel in 1 click.',
    heading1: (name) => (name ? `Hi ${name}, your workspace is ready` : 'Your workspace is ready'),
    heading2: (name) =>
      name ? `Hi ${name}, your workspace is still waiting` : 'Your workspace is still waiting',
    body1: (org) =>
      `You set up ${org} on Matproof. One step is left: pick your plan and add a card. Then your workspace opens and your trial starts.`,
    body2: (org) =>
      `${org} is still set up on Matproof, but the last step is open. Pick your plan and add a card to open your workspace and start your trial.`,
    charge: '€0 today. We email you 3 days and 1 day before the first charge. Cancel in 1 click.',
    button: 'Finish setup',
    help: 'Questions? Reply to this email or write to',
    signoff: 'Malte, Matproof',
  },
  de: {
    subject1: 'Ihr Matproof-Workspace ist bereit',
    subject2: 'Ihr Matproof-Workspace wartet noch auf Sie',
    preview: 'Ein Schritt fehlt noch. Heute 0 €, Kündigung mit 1 Klick.',
    heading1: (name) =>
      name ? `Hallo ${name}, Ihr Workspace ist bereit` : 'Ihr Workspace ist bereit',
    heading2: (name) =>
      name
        ? `Hallo ${name}, Ihr Workspace wartet noch auf Sie`
        : 'Ihr Workspace wartet noch auf Sie',
    body1: (org) =>
      `Sie haben ${org} in Matproof angelegt. Ein Schritt fehlt noch: Plan wählen und Karte hinterlegen. Dann öffnet sich Ihr Workspace und Ihre Testphase beginnt.`,
    body2: (org) =>
      `${org} ist in Matproof angelegt, aber der letzte Schritt ist noch offen. Wählen Sie Ihren Plan und hinterlegen Sie eine Karte, um Ihren Workspace zu öffnen und die Testphase zu starten.`,
    charge:
      'Heute 0 €. Wir schreiben Ihnen 3 Tage und 1 Tag vor der ersten Abbuchung. Kündigung mit 1 Klick.',
    button: 'Einrichtung abschließen',
    help: 'Fragen? Antworten Sie auf diese E-Mail oder schreiben Sie an',
    signoff: 'Malte, Matproof',
  },
  es: {
    subject1: 'Su espacio de Matproof está listo',
    subject2: 'Su espacio de Matproof sigue esperándole',
    preview: 'Falta un paso. 0 € hoy, cancele con 1 clic.',
    heading1: (name) => (name ? `Hola ${name}, su espacio está listo` : 'Su espacio está listo'),
    heading2: (name) =>
      name ? `Hola ${name}, su espacio sigue esperándole` : 'Su espacio sigue esperándole',
    body1: (org) =>
      `Ha creado ${org} en Matproof. Falta un paso: elegir su plan y añadir una tarjeta. Después se abre su espacio y empieza su prueba.`,
    body2: (org) =>
      `${org} sigue creado en Matproof, pero falta el último paso. Elija su plan y añada una tarjeta para abrir su espacio y empezar la prueba.`,
    charge: '0 € hoy. Le escribimos 3 días y 1 día antes del primer cobro. Cancele con 1 clic.',
    button: 'Terminar la configuración',
    help: '¿Preguntas? Responda a este correo o escriba a',
    signoff: 'Malte, Matproof',
  },
  fr: {
    subject1: 'Votre espace Matproof est prêt',
    subject2: 'Votre espace Matproof vous attend toujours',
    preview: "Il reste une étape. 0 € aujourd'hui, résiliation en 1 clic.",
    heading1: (name) => (name ? `Bonjour ${name}, votre espace est prêt` : 'Votre espace est prêt'),
    heading2: (name) =>
      name
        ? `Bonjour ${name}, votre espace vous attend toujours`
        : 'Votre espace vous attend toujours',
    body1: (org) =>
      `Vous avez créé ${org} sur Matproof. Il reste une étape : choisir votre offre et ajouter une carte. Ensuite votre espace s'ouvre et votre essai commence.`,
    body2: (org) =>
      `${org} est toujours créé sur Matproof, mais la dernière étape reste ouverte. Choisissez votre offre et ajoutez une carte pour ouvrir votre espace et commencer l'essai.`,
    charge:
      "0 € aujourd'hui. Nous vous écrivons 3 jours et 1 jour avant le premier prélèvement. Résiliation en 1 clic.",
    button: 'Terminer la configuration',
    help: 'Des questions ? Répondez à cet e-mail ou écrivez à',
    signoff: 'Malte, Matproof',
  },
  it: {
    subject1: 'Il suo workspace Matproof è pronto',
    subject2: 'Il suo workspace Matproof la sta ancora aspettando',
    preview: 'Manca un passo. 0 € oggi, disdetta con 1 clic.',
    heading1: (name) =>
      name ? `Buongiorno ${name}, il suo workspace è pronto` : 'Il suo workspace è pronto',
    heading2: (name) =>
      name
        ? `Buongiorno ${name}, il suo workspace la sta ancora aspettando`
        : 'Il suo workspace la sta ancora aspettando',
    body1: (org) =>
      `Ha creato ${org} su Matproof. Manca un passo: scegliere il piano e aggiungere una carta. Poi il workspace si apre e la prova inizia.`,
    body2: (org) =>
      `${org} è ancora creato su Matproof, ma l'ultimo passo è aperto. Scelga il piano e aggiunga una carta per aprire il workspace e iniziare la prova.`,
    charge:
      '0 € oggi. Le scriviamo 3 giorni e 1 giorno prima del primo addebito. Disdetta con 1 clic.',
    button: 'Completa la configurazione',
    help: 'Domande? Risponda a questa email o scriva a',
    signoff: 'Malte, Matproof',
  },
  nl: {
    subject1: 'Uw Matproof-workspace staat klaar',
    subject2: 'Uw Matproof-workspace wacht nog op u',
    preview: 'Nog één stap. Vandaag € 0, opzeggen met 1 klik.',
    heading1: (name) =>
      name ? `Hallo ${name}, uw workspace staat klaar` : 'Uw workspace staat klaar',
    heading2: (name) =>
      name ? `Hallo ${name}, uw workspace wacht nog op u` : 'Uw workspace wacht nog op u',
    body1: (org) =>
      `U hebt ${org} in Matproof aangemaakt. Er is nog één stap: kies uw plan en voeg een kaart toe. Dan opent uw workspace en begint uw proefperiode.`,
    body2: (org) =>
      `${org} staat nog in Matproof, maar de laatste stap is nog open. Kies uw plan en voeg een kaart toe om uw workspace te openen en de proefperiode te starten.`,
    charge:
      'Vandaag € 0. We mailen u 3 dagen en 1 dag voor de eerste afschrijving. Opzeggen met 1 klik.',
    button: 'Instellen afronden',
    help: 'Vragen? Beantwoord deze e-mail of schrijf naar',
    signoff: 'Malte, Matproof',
  },
};

export const checkoutAbandonedCopy = COPY;

export interface CheckoutAbandonedProps {
  mail: CheckoutAbandonedMail;
  name: string;
  organizationName: string;
  /** Absolute link to /{locale}/upgrade/{orgId}. */
  upgradeUrl: string;
  locale?: CheckoutAbandonedLocale;
}

export const CheckoutAbandonedEmail = ({
  mail = 1,
  name = '',
  organizationName = 'Acme',
  upgradeUrl = 'https://app.matproof.com',
  locale = 'en',
}: CheckoutAbandonedProps) => {
  const t = COPY[locale] ?? COPY.en;

  return (
    <Html>
      <Tailwind>
        <head>
          <Font
            fontFamily="Geist"
            fallbackFontFamily="Helvetica"
            webFont={{
              url: 'https://app.matproof.com/fonts/geist/geist-sans-latin-400-normal.woff2',
              format: 'woff2',
            }}
            fontWeight={400}
            fontStyle="normal"
          />
        </head>

        <Preview>{t.preview}</Preview>

        <Body className="mx-auto my-auto bg-[#fff] font-sans">
          <Container
            className="mx-auto my-[40px] max-w-[600px] border-transparent p-[20px] md:border-[#E8E7E1]"
            style={{ borderStyle: 'solid', borderWidth: 1 }}
          >
            <Section className="mt-[32px]">
              <table
                cellPadding="0"
                cellSpacing="0"
                role="presentation"
                style={{ margin: '0 auto' }}
              >
                <tr>
                  <td style={{ verticalAlign: 'middle', paddingRight: '10px' }}>
                    <Img
                      src="https://matproof.com/logo.png"
                      width="36"
                      height="36"
                      alt="Matproof"
                    />
                  </td>
                  <td
                    style={{
                      verticalAlign: 'middle',
                      fontSize: '22px',
                      fontWeight: 600,
                      color: '#006644',
                    }}
                  >
                    Matproof
                  </td>
                </tr>
              </table>
            </Section>

            <Heading className="mx-0 my-[30px] p-0 text-center text-[24px] font-normal text-[#121212]">
              {mail === 2 ? t.heading2(name) : t.heading1(name)}
            </Heading>

            <Text className="text-[14px] leading-[24px] text-[#121212]">
              {mail === 2 ? t.body2(organizationName) : t.body1(organizationName)}
            </Text>

            <Section
              className="my-[16px] rounded-[8px] p-[20px]"
              style={{ backgroundColor: '#f4f9f7' }}
            >
              <Text className="m-0 text-[16px] font-medium text-[#006644]">{t.charge}</Text>
            </Section>

            <Section className="mt-[24px] mb-[24px] text-center">
              <Button
                className="rounded-[6px] bg-[#006644] px-[24px] py-[12px] text-center text-[14px] font-medium text-white no-underline"
                href={upgradeUrl}
              >
                {t.button}
              </Button>
            </Section>

            <Text className="text-[14px] leading-[24px] text-[#121212]">
              {t.help}{' '}
              <Link href="mailto:malte@matproof.com" className="text-[#006644] underline">
                malte@matproof.com
              </Link>
            </Text>

            <Text className="text-[14px] leading-[24px] text-[#121212]">{t.signoff}</Text>

            <Hr className="my-[24px]" />

            <Footer />
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
};

export default CheckoutAbandonedEmail;
