/**
 * Copy for the behaviour-triggered onboarding emails
 * (apps/api/src/trigger/onboarding/onboarding-email-schedule.ts).
 *
 * These are written as short personal notes from Malte, not as designed
 * marketing mail: plain text, one link, one question at the end. English and
 * German only. A founder note in a third language would read as a machine
 * translation, so the other locales get English.
 *
 * Rules for editing (from ~/.claude/writing-rules.md): no em dashes, no hype,
 * no product descriptions, one question and then stop.
 */

export type BehaviourEmailLocale = 'en' | 'de';

export function behaviourLocale(locale: string | null | undefined): BehaviourEmailLocale {
  return locale === 'de' ? 'de' : 'en';
}

function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

export interface BehaviourEmailCopy {
  connect: {
    /** 1 hour after onboarding, nothing connected. */
    subject: (provider: string) => string;
    preview: (provider: string) => string;
    greeting: (name: string) => string;
    firstBody: (provider: string, org: string) => string;
    secondBody: (provider: string, org: string) => string;
    linkLabel: (provider: string) => string;
    firstQuestion: string;
    secondQuestion: string;
  };
  firstFix: {
    subject: (failing: number) => string;
    preview: string;
    greeting: (name: string) => string;
    body: (provider: string, failing: number) => string;
    firstOne: (checkName: string) => string;
    linkLabel: string;
    after: string;
    question: string;
  };
  summary: {
    subject: (org: string, passing: number, failing: number) => string;
    preview: string;
    greeting: (name: string) => string;
    intro: (org: string) => string;
    connected: (names: string[]) => string;
    passing: (n: number) => string;
    failing: (n: number) => string;
    policies: (published: number, total: number) => string;
    linkLabel: string;
    question: string;
    questionNothingConnected: string;
  };
  winBack: {
    subject30: (name: string) => string;
    subject60: (org: string) => string;
    preview: string;
    greeting: (name: string) => string;
    opener: (policies: number, controls: number, org: string) => string;
    openerNoUsage: (org: string) => string;
    stillThere: string;
    linkLabel: string;
    question30: string;
    body60: (policies: number, controls: number, org: string) => string;
    body60NoUsage: (org: string) => string;
    question60: string;
  };
  signoff: string;
}

export const behaviourEmailCopy: Record<BehaviourEmailLocale, BehaviourEmailCopy> = {
  en: {
    connect: {
      subject: (provider) => `2 minutes: connect ${provider}`,
      preview: (provider) => `${provider} is not connected yet.`,
      greeting: (name) => `Hi ${name},`,
      firstBody: (provider, org) =>
        `I've seen that you set up ${org} on Matproof, but ${provider} isn't connected yet. It takes about 2 minutes, and then the first checks run on their own.`,
      secondBody: (provider, org) =>
        `${provider} still isn't connected for ${org}. It's the step where Matproof starts to check things for you, and it takes about 2 minutes.`,
      linkLabel: (provider) => `Connect ${provider}`,
      firstQuestion: 'Did something get in the way?',
      secondQuestion: "Is it the access it asks for that holds you back, or did you just not get to it yet?",
    },
    firstFix: {
      subject: (failing) =>
        `${failing} ${plural(failing, 'check fails', 'checks fail')}, here is the first one to fix`,
      preview: 'One check to start with.',
      greeting: (name) => `Hi ${name},`,
      body: (provider, failing) =>
        `I've seen that ${provider} is connected, and ${failing} ${plural(failing, 'check fails', 'checks fail')} right now.`,
      firstOne: (checkName) => `The one I would start with is "${checkName}".`,
      linkLabel: 'Open the check',
      after: 'Once it is fixed, it turns green on the next daily run.',
      question: 'Is that one something you can change yourself, or does someone else own it?',
    },
    summary: {
      subject: (org, passing, failing) =>
        `${org} after 10 days: ${passing} ${plural(passing, 'check passes', 'checks pass')}, ${failing} to fix`,
      preview: 'Where you are after 10 days.',
      greeting: (name) => `Hi ${name},`,
      intro: (org) => `here is where ${org} is after 10 days:`,
      connected: (names) =>
        names.length > 0 ? `Connected: ${names.join(', ')}` : 'Connected: nothing yet',
      passing: (n) => `Checks that pass: ${n}`,
      failing: (n) => `Checks to fix: ${n}`,
      policies: (published, total) => `Policies published: ${published} of ${total}`,
      linkLabel: 'Open Matproof',
      question: "So I'm curious, what would make the next week easier for you?",
      questionNothingConnected: "So I'm curious, what stopped you from connecting a system so far?",
    },
    winBack: {
      subject30: (name) => `What got in the way, ${name}?`,
      subject60: (org) => `One question about ${org}`,
      preview: 'One question.',
      greeting: (name) => `Hi ${name},`,
      opener: (policies, controls, org) =>
        `You built ${policies} ${plural(policies, 'policy', 'policies')} and ${controls} ${plural(controls, 'control', 'controls')} for ${org}, then stopped.`,
      openerNoUsage: (org) => `You started a trial for ${org} on Matproof, then stopped.`,
      stillThere: 'Your workspace is still there if you want to pick it up again.',
      linkLabel: 'Open your workspace',
      question30: 'What got in the way?',
      body60: (policies, controls, org) =>
        `Two months ago you built ${policies} ${plural(policies, 'policy', 'policies')} and ${controls} ${plural(controls, 'control', 'controls')} for ${org} on Matproof. I'm trying to understand why people stop, and I read every reply myself.`,
      body60NoUsage: (org) =>
        `Two months ago you started a trial for ${org} on Matproof. I'm trying to understand why people stop, and I read every reply myself.`,
      question60: 'Was it more the price, or the time it takes to set up?',
    },
    signoff: 'Malte',
  },
  de: {
    connect: {
      subject: (provider) => `2 Minuten: ${provider} verbinden`,
      preview: (provider) => `${provider} ist noch nicht verbunden.`,
      greeting: (name) => `Hallo ${name},`,
      firstBody: (provider, org) =>
        `ich habe gesehen, dass Sie ${org} in Matproof angelegt haben, aber ${provider} ist noch nicht verbunden. Das dauert etwa 2 Minuten, und danach laufen die ersten Checks von selbst.`,
      secondBody: (provider, org) =>
        `${provider} ist für ${org} immer noch nicht verbunden. Ab diesem Schritt prüft Matproof Dinge für Sie, und er dauert etwa 2 Minuten.`,
      linkLabel: (provider) => `${provider} verbinden`,
      firstQuestion: 'Ist etwas dazwischengekommen?',
      secondQuestion: 'Sind es die Berechtigungen, die Sie zögern lassen, oder sind Sie einfach noch nicht dazu gekommen?',
    },
    firstFix: {
      subject: (failing) =>
        `${failing} ${plural(failing, 'Check schlägt', 'Checks schlagen')} fehl, hier ist der erste`,
      preview: 'Ein Check für den Anfang.',
      greeting: (name) => `Hallo ${name},`,
      body: (provider, failing) =>
        `ich habe gesehen, dass ${provider} verbunden ist, und gerade ${plural(failing, 'schlägt', 'schlagen')} ${failing} ${plural(failing, 'Check', 'Checks')} fehl.`,
      firstOne: (checkName) => `Ich würde mit "${checkName}" anfangen.`,
      linkLabel: 'Check öffnen',
      after: 'Sobald er behoben ist, wird er beim nächsten täglichen Lauf grün.',
      question: 'Können Sie das selbst ändern, oder ist jemand anderes dafür zuständig?',
    },
    summary: {
      subject: (org, passing, failing) =>
        `${org} nach 10 Tagen: ${passing} ${plural(passing, 'Check bestanden', 'Checks bestanden')}, ${failing} offen`,
      preview: 'Wo Sie nach 10 Tagen stehen.',
      greeting: (name) => `Hallo ${name},`,
      intro: (org) => `so steht ${org} nach 10 Tagen:`,
      connected: (names) =>
        names.length > 0 ? `Verbunden: ${names.join(', ')}` : 'Verbunden: noch nichts',
      passing: (n) => `Bestandene Checks: ${n}`,
      failing: (n) => `Offene Checks: ${n}`,
      policies: (published, total) => `Veröffentlichte Richtlinien: ${published} von ${total}`,
      linkLabel: 'Matproof öffnen',
      question: 'Was würde Ihnen die nächste Woche leichter machen?',
      questionNothingConnected: 'Was hat Sie bisher davon abgehalten, ein System zu verbinden?',
    },
    winBack: {
      subject30: (name) => `Was ist dazwischengekommen, ${name}?`,
      subject60: (org) => `Eine Frage zu ${org}`,
      preview: 'Eine Frage.',
      greeting: (name) => `Hallo ${name},`,
      opener: (policies, controls, org) =>
        `Sie haben ${policies} ${plural(policies, 'Richtlinie', 'Richtlinien')} und ${controls} ${plural(controls, 'Kontrolle', 'Kontrollen')} für ${org} angelegt und dann aufgehört.`,
      openerNoUsage: (org) => `Sie haben eine Testphase für ${org} in Matproof gestartet und dann aufgehört.`,
      stillThere: 'Ihr Workspace ist noch da, falls Sie weitermachen möchten.',
      linkLabel: 'Workspace öffnen',
      question30: 'Was ist dazwischengekommen?',
      body60: (policies, controls, org) =>
        `Vor zwei Monaten haben Sie ${policies} ${plural(policies, 'Richtlinie', 'Richtlinien')} und ${controls} ${plural(controls, 'Kontrolle', 'Kontrollen')} für ${org} in Matproof angelegt. Ich versuche zu verstehen, warum Leute aufhören, und ich lese jede Antwort selbst.`,
      body60NoUsage: (org) =>
        `Vor zwei Monaten haben Sie eine Testphase für ${org} in Matproof gestartet. Ich versuche zu verstehen, warum Leute aufhören, und ich lese jede Antwort selbst.`,
      question60: 'Lag es eher am Preis, oder an der Zeit für die Einrichtung?',
    },
    signoff: 'Malte',
  },
};

/**
 * Copy for the two no-integration activation notes (trust_1h and
 * questionnaire_24h in onboarding-email-selection.ts). Most trials never
 * connect an integration, so these point at value that needs none.
 *
 * Unlike the founder notes above, these exist in all six app locales: they
 * describe a product step, not a personal question, and a new trial in
 * France or Spain should not get a first mail in English.
 */
export type ActivationEmailLocale = 'en' | 'de' | 'es' | 'fr' | 'it' | 'nl';

const ACTIVATION_LOCALES: readonly ActivationEmailLocale[] = ['en', 'de', 'es', 'fr', 'it', 'nl'];

export function activationLocale(locale: string | null | undefined): ActivationEmailLocale {
  const short = (locale ?? '').toLowerCase().slice(0, 2);
  return (ACTIVATION_LOCALES as readonly string[]).includes(short) ? (short as ActivationEmailLocale) : 'en';
}

export interface ActivationEmailCopy {
  trust: {
    subject: string;
    preview: string;
    /** Empty name gives a greeting without a name. */
    greeting: (name: string) => string;
    body: (org: string) => string;
    linkLabel: string;
    question: string;
  };
  questionnaire: {
    subject: string;
    preview: string;
    greeting: (name: string) => string;
    body: (org: string) => string;
    sample: string;
    linkLabel: string;
    question: string;
  };
  signoff: string;
}

export const activationEmailCopy: Record<ActivationEmailLocale, ActivationEmailCopy> = {
  en: {
    trust: {
      subject: 'Your trust portal is ready to turn on',
      preview: 'A public security page for your customers.',
      greeting: (name) => (name ? `Hi ${name},` : 'Hi,'),
      body: (org) =>
        `Your Matproof workspace for ${org} includes a trust portal. It is a public page where customers can see how you handle security and ask for documents. Turning it on takes about a minute, and you can turn it off again at any time.`,
      linkLabel: 'Open the trust portal',
      question: 'Would a page like this save you some emails with customers?',
    },
    questionnaire: {
      subject: 'Answer your first security questionnaire in 5 minutes',
      preview: 'Try it with the built-in sample, no file needed.',
      greeting: (name) => (name ? `Hi ${name},` : 'Hi,'),
      body: (org) =>
        `When a customer sends ${org} a security questionnaire, Matproof drafts the answers from your policies.`,
      sample:
        'You can try it now with the built-in sample questionnaire, so you do not need a file. If your policies are not published yet, the page lets you publish the core ones in one click.',
      linkLabel: 'Answer the sample questionnaire',
      question: 'Do your customers send you questionnaires like this?',
    },
    signoff: 'Malte',
  },
  de: {
    trust: {
      subject: 'Ihr Trust-Portal ist bereit',
      preview: 'Eine öffentliche Sicherheitsseite für Ihre Kunden.',
      greeting: (name) => (name ? `Hallo ${name},` : 'Hallo,'),
      body: (org) =>
        `Ihr Matproof-Workspace für ${org} enthält ein Trust-Portal. Das ist eine öffentliche Seite, auf der Kunden sehen, wie Sie mit Sicherheit umgehen, und Dokumente anfragen können. Das Einschalten dauert etwa eine Minute, und Sie können es jederzeit wieder ausschalten.`,
      linkLabel: 'Trust-Portal öffnen',
      question: 'Würde Ihnen so eine Seite E-Mails mit Kunden ersparen?',
    },
    questionnaire: {
      subject: 'Ihr erster Sicherheitsfragebogen in 5 Minuten',
      preview: 'Mit dem eingebauten Beispiel, ohne eigene Datei.',
      greeting: (name) => (name ? `Hallo ${name},` : 'Hallo,'),
      body: (org) =>
        `Wenn ein Kunde ${org} einen Sicherheitsfragebogen schickt, entwirft Matproof die Antworten aus Ihren Richtlinien.`,
      sample:
        'Sie können das jetzt mit dem eingebauten Beispielfragebogen testen, Sie brauchen also keine Datei. Falls Ihre Richtlinien noch nicht veröffentlicht sind, können Sie die wichtigsten dort mit einem Klick veröffentlichen.',
      linkLabel: 'Beispielfragebogen beantworten',
      question: 'Schicken Ihnen Ihre Kunden solche Fragebögen?',
    },
    signoff: 'Malte',
  },
  es: {
    trust: {
      subject: 'Su portal de confianza está listo para activarse',
      preview: 'Una página pública de seguridad para sus clientes.',
      greeting: (name) => (name ? `Hola ${name}:` : 'Hola:'),
      body: (org) =>
        `Su espacio de Matproof para ${org} incluye un portal de confianza. Es una página pública donde sus clientes ven cómo gestiona la seguridad y pueden pedir documentos. Activarlo lleva un minuto, y puede desactivarlo cuando quiera.`,
      linkLabel: 'Abrir el portal de confianza',
      question: '¿Le ahorraría una página así algunos correos con clientes?',
    },
    questionnaire: {
      subject: 'Responda su primer cuestionario de seguridad en 5 minutos',
      preview: 'Pruébelo con el ejemplo incluido, sin archivo.',
      greeting: (name) => (name ? `Hola ${name}:` : 'Hola:'),
      body: (org) =>
        `Cuando un cliente envía a ${org} un cuestionario de seguridad, Matproof prepara un borrador de las respuestas a partir de sus políticas.`,
      sample:
        'Puede probarlo ahora con el cuestionario de ejemplo incluido, así que no necesita ningún archivo. Si sus políticas aún no están publicadas, la página le permite publicar las principales con un clic.',
      linkLabel: 'Responder el cuestionario de ejemplo',
      question: '¿Sus clientes le envían cuestionarios como este?',
    },
    signoff: 'Malte',
  },
  fr: {
    trust: {
      subject: 'Votre portail de confiance est prêt à être activé',
      preview: 'Une page sécurité publique pour vos clients.',
      greeting: (name) => (name ? `Bonjour ${name},` : 'Bonjour,'),
      body: (org) =>
        `Votre espace Matproof pour ${org} comprend un portail de confiance. C'est une page publique où vos clients voient comment vous gérez la sécurité et peuvent demander des documents. L'activer prend environ une minute, et vous pouvez le désactiver à tout moment.`,
      linkLabel: 'Ouvrir le portail de confiance',
      question: 'Une page comme celle-ci vous éviterait-elle quelques e-mails avec vos clients ?',
    },
    questionnaire: {
      subject: 'Répondez à votre premier questionnaire de sécurité en 5 minutes',
      preview: "Essayez avec l'exemple intégré, sans fichier.",
      greeting: (name) => (name ? `Bonjour ${name},` : 'Bonjour,'),
      body: (org) =>
        `Quand un client envoie un questionnaire de sécurité à ${org}, Matproof rédige un brouillon des réponses à partir de vos politiques.`,
      sample:
        "Vous pouvez l'essayer maintenant avec le questionnaire d'exemple intégré, vous n'avez donc besoin d'aucun fichier. Si vos politiques ne sont pas encore publiées, la page vous permet de publier les principales en un clic.",
      linkLabel: "Répondre au questionnaire d'exemple",
      question: 'Vos clients vous envoient-ils des questionnaires de ce type ?',
    },
    signoff: 'Malte',
  },
  it: {
    trust: {
      subject: 'Il suo trust portal è pronto per essere attivato',
      preview: 'Una pagina pubblica sulla sicurezza per i suoi clienti.',
      greeting: (name) => (name ? `Buongiorno ${name},` : 'Buongiorno,'),
      body: (org) =>
        `Il suo workspace Matproof per ${org} include un trust portal. È una pagina pubblica dove i clienti vedono come gestite la sicurezza e possono chiedere documenti. Attivarlo richiede circa un minuto, e può disattivarlo in qualsiasi momento.`,
      linkLabel: 'Apri il trust portal',
      question: 'Una pagina così le farebbe risparmiare qualche email con i clienti?',
    },
    questionnaire: {
      subject: 'Risponda al suo primo questionario di sicurezza in 5 minuti',
      preview: "Lo provi con l'esempio incluso, senza file.",
      greeting: (name) => (name ? `Buongiorno ${name},` : 'Buongiorno,'),
      body: (org) =>
        `Quando un cliente invia a ${org} un questionario di sicurezza, Matproof prepara una bozza delle risposte a partire dalle vostre policy.`,
      sample:
        "Può provarlo subito con il questionario di esempio incluso, quindi non serve nessun file. Se le policy non sono ancora pubblicate, la pagina le permette di pubblicare quelle principali con un clic.",
      linkLabel: 'Rispondi al questionario di esempio',
      question: 'I suoi clienti le mandano questionari come questo?',
    },
    signoff: 'Malte',
  },
  nl: {
    trust: {
      subject: 'Uw trust portal staat klaar om aan te zetten',
      preview: 'Een openbare beveiligingspagina voor uw klanten.',
      greeting: (name) => (name ? `Hallo ${name},` : 'Hallo,'),
      body: (org) =>
        `Uw Matproof-workspace voor ${org} heeft een trust portal. Dat is een openbare pagina waar klanten zien hoe u met beveiliging omgaat en documenten kunnen opvragen. Aanzetten duurt ongeveer een minuut, en u kunt het altijd weer uitzetten.`,
      linkLabel: 'Trust portal openen',
      question: 'Zou zo een pagina u e-mails met klanten besparen?',
    },
    questionnaire: {
      subject: 'Beantwoord uw eerste beveiligingsvragenlijst in 5 minuten',
      preview: 'Probeer het met het ingebouwde voorbeeld, zonder bestand.',
      greeting: (name) => (name ? `Hallo ${name},` : 'Hallo,'),
      body: (org) =>
        `Als een klant ${org} een beveiligingsvragenlijst stuurt, schrijft Matproof een concept van de antwoorden op basis van uw beleid.`,
      sample:
        'U kunt het nu proberen met de ingebouwde voorbeeldvragenlijst, dus u hebt geen bestand nodig. Als uw beleid nog niet is gepubliceerd, kunt u op die pagina het kernbeleid met één klik publiceren.',
      linkLabel: 'Voorbeeldvragenlijst beantwoorden',
      question: 'Sturen uw klanten u zulke vragenlijsten?',
    },
    signoff: 'Malte',
  },
};
