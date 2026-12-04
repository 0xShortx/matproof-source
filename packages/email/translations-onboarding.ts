export type OnboardingEmailLocale = 'en' | 'de' | 'fr' | 'es' | 'nl' | 'it';

export interface OnboardingEmailTranslations {
  startFirstTask: {
    subject: (framework: string) => string;
    preview: string;
    heading: (name: string) => string;
    intro: (framework: string, orgName: string) => string;
    tasksReady: string;
    button: string;
    help: string;
    signoff: string;
  };
  inviteTeam: {
    subject: string;
    preview: string;
    heading: (name: string) => string;
    intro: (orgName: string) => string;
    reason1: string;
    reason2: string;
    reason3: string;
    button: string;
    help: string;
    signoff: string;
  };
  progressCheck: {
    subject: (orgName: string) => string;
    preview: string;
    heading: (name: string) => string;
    intro: (orgName: string) => string;
    controlsDone: (done: number, total: number) => string;
    nudge: string;
    button: string;
    help: string;
    signoff: string;
  };
}

const translations: Record<OnboardingEmailLocale, OnboardingEmailTranslations> = {
  en: {
    startFirstTask: {
      subject: (framework) => `Your ${framework} tasks are ready — start here`,
      preview: 'Your compliance workspace is set up. Here is where to begin.',
      heading: (name) => `Ready to start, ${name}?`,
      intro: (framework, orgName) =>
        `Three days ago, ${orgName} chose ${framework} as a compliance target. Your workspace is fully configured — policies and controls have been generated. Now it is time to assign the first tasks to your team.`,
      tasksReady:
        'Start with ICT risk management — it is the foundation every other requirement builds on. Your AI assistant can walk you through each article if you have questions.',
      button: 'Open my compliance dashboard',
      help: 'Questions? Reply to this email or reach out at',
      signoff: 'Let us get you compliant.',
    },
    inviteTeam: {
      subject: 'Compliance needs your whole team',
      preview: 'You are the only one in your Matproof workspace. That needs to change.',
      heading: (name) => `${name}, you cannot do this alone`,
      intro: (orgName) =>
        `A week in, and you are still the only member of ${orgName}'s Matproof workspace. Compliance frameworks require sign-off from multiple stakeholders — your IT lead, legal team, and department heads all have tasks that only they can complete.`,
      reason1: 'Policy acceptance requires each employee to acknowledge and sign.',
      reason2: 'Controls are assigned to specific owners across your organisation.',
      reason3: 'Auditors will want evidence of cross-team participation.',
      button: 'Invite team members',
      help: 'Questions? Reply to this email or reach out at',
      signoff: 'Compliance is a team sport.',
    },
    progressCheck: {
      subject: (orgName) => `${orgName}'s compliance score — two weeks in`,
      preview: 'See where you stand and what to focus on next.',
      heading: (name) => `Two weeks in, ${name}`,
      intro: (orgName) =>
        `Here is a quick update on ${orgName}'s compliance progress. Most teams complete their first major milestone in weeks 3-4. You are right on track — here is what to focus on now.`,
      controlsDone: (done, total) =>
        `${done} of ${total} controls addressed so far.`,
      nudge:
        'The fastest path to your first milestone: assign all open tasks, get policies accepted by your team, and book your first internal review.',
      button: 'View my compliance dashboard',
      help: 'Questions? Reply to this email or reach out at',
      signoff: 'Keep going — you are closer than you think.',
    },
  },
  de: {
    startFirstTask: {
      subject: (framework) => `Ihre ${framework}-Aufgaben sind bereit — hier starten`,
      preview: 'Ihr Compliance-Workspace ist eingerichtet. Hier erfahren Sie, wie Sie beginnen.',
      heading: (name) => `Bereit zum Start, ${name}?`,
      intro: (framework, orgName) =>
        `Vor drei Tagen hat ${orgName} ${framework} als Compliance-Ziel ausgewaehlt. Ihr Workspace ist vollstaendig konfiguriert — Richtlinien und Kontrollen wurden bereits generiert. Jetzt ist es an der Zeit, die ersten Aufgaben an Ihr Team zu vergeben.`,
      tasksReady:
        'Beginnen Sie mit dem IKT-Risikomanagement — es ist das Fundament, auf dem alle anderen Anforderungen aufbauen. Unser KI-Assistent beantwortet Ihre Fragen zu den einzelnen Artikeln.',
      button: 'Zum Compliance-Dashboard',
      help: 'Fragen? Antworten Sie auf diese E-Mail oder schreiben Sie an',
      signoff: 'Auf zu Ihrer Compliance.',
    },
    inviteTeam: {
      subject: 'Compliance braucht Ihr gesamtes Team',
      preview: 'Sie sind noch allein in Ihrem Matproof-Workspace. Das sollte sich aendern.',
      heading: (name) => `${name}, Compliance ist keine Einzelaufgabe`,
      intro: (orgName) =>
        `Eine Woche nach dem Start sind Sie noch immer das einzige Mitglied im Matproof-Workspace von ${orgName}. Compliance-Frameworks erfordern die Mitwirkung mehrerer Stakeholder — Ihre IT-Leitung, Rechtsabteilung und Fuehrungskraefte haben Aufgaben, die nur sie ausfuehren koennen.`,
      reason1: 'Richtlinien muessen von jedem Mitarbeiter bestaetigt und unterzeichnet werden.',
      reason2: 'Kontrollen werden bestimmten Verantwortlichen in Ihrer Organisation zugewiesen.',
      reason3: 'Prueferinnen und Pruefer benoetigen Nachweise fuer die abteilungsuebergreifende Beteiligung.',
      button: 'Teammitglieder einladen',
      help: 'Fragen? Antworten Sie auf diese E-Mail oder schreiben Sie an',
      signoff: 'Compliance ist Teamarbeit.',
    },
    progressCheck: {
      subject: (orgName) => `Compliance-Stand von ${orgName} — zwei Wochen nach dem Start`,
      preview: 'Sehen Sie, wo Sie stehen und worauf Sie sich als Naechstes konzentrieren sollten.',
      heading: (name) => `Zwei Wochen vergangen, ${name}`,
      intro: (orgName) =>
        `Hier ist ein kurzes Update zum Compliance-Fortschritt von ${orgName}. Die meisten Teams erreichen ihren ersten groesseren Meilenstein in Woche 3-4. Sie sind genau auf Kurs — hier ist, worauf Sie sich jetzt konzentrieren sollten.`,
      controlsDone: (done, total) =>
        `${done} von ${total} Kontrollen bisher bearbeitet.`,
      nudge:
        'Der schnellste Weg zu Ihrem ersten Meilenstein: alle offenen Aufgaben vergeben, Richtlinien vom Team bestaetigen lassen und den ersten internen Review ansetzen.',
      button: 'Zum Compliance-Dashboard',
      help: 'Fragen? Antworten Sie auf diese E-Mail oder schreiben Sie an',
      signoff: 'Weitermachen — Sie sind naeher am Ziel, als Sie denken.',
    },
  },
  fr: {
    startFirstTask: {
      subject: (framework) => `Vos taches ${framework} sont prets — commencez ici`,
      preview: 'Votre espace de travail conformite est configure. Voici comment demarrer.',
      heading: (name) => `Pret a commencer, ${name} ?`,
      intro: (framework, orgName) =>
        `Il y a trois jours, ${orgName} a choisi ${framework} comme objectif de conformite. Votre espace de travail est entierement configure — les politiques et les controles ont ete generes. Il est maintenant temps d'attribuer les premieres taches a votre equipe.`,
      tasksReady:
        "Commencez par la gestion des risques TIC — c'est le fondement sur lequel reposent toutes les autres exigences. Notre assistant IA peut vous guider a travers chaque article si vous avez des questions.",
      button: 'Ouvrir mon tableau de bord',
      help: 'Des questions ? Repondez a cet e-mail ou ecrivez-nous a',
      signoff: 'Cap sur la conformite.',
    },
    inviteTeam: {
      subject: 'La conformite necessite toute votre equipe',
      preview: 'Vous etes seul dans votre espace Matproof. Cela doit changer.',
      heading: (name) => `${name}, vous ne pouvez pas faire cela seul`,
      intro: (orgName) =>
        `Une semaine apres le demarrage, vous etes toujours le seul membre de l'espace Matproof de ${orgName}. Les referentiels de conformite exigent la participation de plusieurs parties prenantes — votre responsable informatique, votre equipe juridique et vos responsables departementaux ont des taches qui ne peuvent etre accomplies que par eux.`,
      reason1: "L'acceptation des politiques exige que chaque employe les reconnaisse et les signe.",
      reason2: "Les controles sont attribues a des responsables specifiques au sein de votre organisation.",
      reason3: "Les auditeurs exigeront des preuves d'une participation pluridisciplinaire.",
      button: "Inviter des membres de l'equipe",
      help: "Des questions ? Repondez a cet e-mail ou ecrivez-nous a",
      signoff: "La conformite est un sport d'equipe.",
    },
    progressCheck: {
      subject: (orgName) => `Score de conformite de ${orgName} — deux semaines apres le lancement`,
      preview: 'Voyez ou vous en etes et ce sur quoi vous concentrer ensuite.',
      heading: (name) => `Deux semaines deja, ${name}`,
      intro: (orgName) =>
        `Voici une mise a jour rapide sur la progression de la conformite de ${orgName}. La plupart des equipes atteignent leur premier jalon majeur en semaines 3-4. Vous etes exactement dans les temps — voici ce sur quoi vous concentrer maintenant.`,
      controlsDone: (done, total) =>
        `${done} controles sur ${total} traites jusqu'ici.`,
      nudge:
        'Le chemin le plus rapide vers votre premier jalon : attribuer toutes les taches ouvertes, faire accepter les politiques par votre equipe et planifier votre premiere revue interne.',
      button: 'Voir mon tableau de bord',
      help: 'Des questions ? Repondez a cet e-mail ou ecrivez-nous a',
      signoff: 'Continuez — vous etes plus pres que vous ne le pensez.',
    },
  },
  es: {
    startFirstTask: {
      subject: (framework) => `Sus tareas de ${framework} estan listas — empiece aqui`,
      preview: 'Su espacio de trabajo de cumplimiento esta configurado. Aqui le explicamos como empezar.',
      heading: (name) => `Listo para empezar, ${name}?`,
      intro: (framework, orgName) =>
        `Hace tres dias, ${orgName} eligio ${framework} como objetivo de cumplimiento. Su espacio de trabajo esta completamente configurado — las politicas y los controles ya han sido generados. Ahora es el momento de asignar las primeras tareas a su equipo.`,
      tasksReady:
        'Empiece por la gestion de riesgos de TIC — es el fundamento sobre el que se construyen todos los demas requisitos. Nuestro asistente de IA puede guiarle a traves de cada articulo si tiene preguntas.',
      button: 'Abrir mi panel de cumplimiento',
      help: 'Preguntas? Responda a este correo o escribanos a',
      signoff: 'Vamos a lograr su cumplimiento.',
    },
    inviteTeam: {
      subject: 'El cumplimiento necesita a todo su equipo',
      preview: 'Usted es el unico en su espacio de Matproof. Eso tiene que cambiar.',
      heading: (name) => `${name}, no puede hacer esto solo`,
      intro: (orgName) =>
        `Una semana despues del inicio, usted sigue siendo el unico miembro del espacio de Matproof de ${orgName}. Los marcos de cumplimiento requieren la participacion de multiples partes interesadas — su responsable de TI, el equipo juridico y los responsables de departamento tienen tareas que solo ellos pueden completar.`,
      reason1: 'La aceptacion de politicas requiere que cada empleado las reconozca y firme.',
      reason2: 'Los controles se asignan a responsables especificos de su organizacion.',
      reason3: 'Los auditores requeriran evidencia de participacion interdepartamental.',
      button: 'Invitar a miembros del equipo',
      help: 'Preguntas? Responda a este correo o escribanos a',
      signoff: 'El cumplimiento es un deporte de equipo.',
    },
    progressCheck: {
      subject: (orgName) => `Puntuacion de cumplimiento de ${orgName} — dos semanas despues`,
      preview: 'Vea donde se encuentra y en que concentrarse a continuacion.',
      heading: (name) => `Dos semanas, ${name}`,
      intro: (orgName) =>
        `Aqui tiene una rapida actualizacion sobre el progreso de cumplimiento de ${orgName}. La mayoria de los equipos alcanzan su primer hito importante en las semanas 3-4. Va exactamente por buen camino — esto es en lo que debe centrarse ahora.`,
      controlsDone: (done, total) =>
        `${done} de ${total} controles tratados hasta ahora.`,
      nudge:
        'El camino mas rapido hacia su primer hito: asigne todas las tareas abiertas, consiga que su equipo acepte las politicas y programe su primera revision interna.',
      button: 'Ver mi panel de cumplimiento',
      help: 'Preguntas? Responda a este correo o escribanos a',
      signoff: 'Siga adelante — esta mas cerca de lo que cree.',
    },
  },
  nl: {
    startFirstTask: {
      subject: (framework) => `Uw ${framework}-taken zijn klaar — begin hier`,
      preview: 'Uw compliance-werkruimte is ingesteld. Hier leest u hoe u kunt beginnen.',
      heading: (name) => `Klaar om te beginnen, ${name}?`,
      intro: (framework, orgName) =>
        `Drie dagen geleden koos ${orgName} ${framework} als compliance-doel. Uw werkruimte is volledig geconfigureerd — beleid en maatregelen zijn al gegenereerd. Nu is het tijd om de eerste taken aan uw team toe te wijzen.`,
      tasksReady:
        'Begin met ICT-risicobeheer — dit is de basis waarop alle andere vereisten zijn gebouwd. Onze AI-assistent kan u door elk artikel begeleiden als u vragen heeft.',
      button: 'Open mijn compliance-dashboard',
      help: 'Vragen? Antwoord op deze e-mail of neem contact op via',
      signoff: 'Op naar uw compliance.',
    },
    inviteTeam: {
      subject: 'Compliance vereist uw hele team',
      preview: 'U bent de enige in uw Matproof-werkruimte. Dat moet veranderen.',
      heading: (name) => `${name}, u kunt dit niet alleen doen`,
      intro: (orgName) =>
        `Een week na de start bent u nog steeds het enige lid van de Matproof-werkruimte van ${orgName}. Compliance-frameworks vereisen de betrokkenheid van meerdere belanghebbenden — uw IT-verantwoordelijke, juridisch team en afdelingshoofden hebben taken die alleen zij kunnen uitvoeren.`,
      reason1: 'Beleidsacceptatie vereist dat elke medewerker het beleid erkent en ondertekent.',
      reason2: 'Maatregelen worden toegewezen aan specifieke eigenaren binnen uw organisatie.',
      reason3: 'Auditors zullen bewijs van cross-functionele deelname vereisen.',
      button: 'Teamleden uitnodigen',
      help: 'Vragen? Antwoord op deze e-mail of neem contact op via',
      signoff: 'Compliance is een teamsport.',
    },
    progressCheck: {
      subject: (orgName) => `Compliance-score van ${orgName} — twee weken later`,
      preview: 'Bekijk waar u staat en waarop u zich hierna moet richten.',
      heading: (name) => `Twee weken verder, ${name}`,
      intro: (orgName) =>
        `Hier is een korte update over de compliance-voortgang van ${orgName}. De meeste teams bereiken hun eerste grote mijlpaal in week 3-4. U bent precies op schema — dit is waarop u zich nu moet richten.`,
      controlsDone: (done, total) =>
        `${done} van ${total} maatregelen tot nu toe behandeld.`,
      nudge:
        'De snelste weg naar uw eerste mijlpaal: wijs alle openstaande taken toe, laat uw team het beleid accepteren en plan uw eerste interne review.',
      button: 'Bekijk mijn compliance-dashboard',
      help: 'Vragen? Antwoord op deze e-mail of neem contact op via',
      signoff: 'Ga door — u bent dichterbij dan u denkt.',
    },
  },
  it: {
    startFirstTask: {
      subject: (framework) => `Le sue attivita ${framework} sono pronte — inizi qui`,
      preview: 'Il suo spazio di lavoro per la conformita e configurato. Ecco come iniziare.',
      heading: (name) => `Pronto per iniziare, ${name}?`,
      intro: (framework, orgName) =>
        `Tre giorni fa, ${orgName} ha scelto ${framework} come obiettivo di conformita. Il suo spazio di lavoro e completamente configurato — le politiche e i controlli sono stati gia generati. Ora e il momento di assegnare le prime attivita al suo team.`,
      tasksReady:
        'Inizi con la gestione del rischio ICT — e il fondamento su cui si costruiscono tutti gli altri requisiti. Il nostro assistente AI puo guidarla attraverso ogni articolo in caso di domande.',
      button: 'Apri il mio pannello di conformita',
      help: 'Domande? Risponda a questa e-mail o scriva a',
      signoff: 'Verso la sua conformita.',
    },
    inviteTeam: {
      subject: 'La conformita richiede tutto il suo team',
      preview: 'E l\'unico nel suo spazio Matproof. Questo deve cambiare.',
      heading: (name) => `${name}, non puo farlo da solo`,
      intro: (orgName) =>
        `Una settimana dopo l'inizio, lei e ancora l'unico membro dello spazio Matproof di ${orgName}. I framework di conformita richiedono il coinvolgimento di piu parti interessate — il responsabile IT, il team legale e i responsabili di reparto hanno attivita che solo loro possono completare.`,
      reason1: 'L\'accettazione delle politiche richiede che ogni dipendente le riconosca e le firmi.',
      reason2: 'I controlli vengono assegnati a responsabili specifici all\'interno della sua organizzazione.',
      reason3: 'I revisori richiederanno prove di partecipazione trasversale tra i reparti.',
      button: 'Invita i membri del team',
      help: 'Domande? Risponda a questa e-mail o scriva a',
      signoff: 'La conformita e uno sport di squadra.',
    },
    progressCheck: {
      subject: (orgName) => `Punteggio di conformita di ${orgName} — due settimane dopo`,
      preview: 'Veda dove si trova e su cosa concentrarsi ora.',
      heading: (name) => `Due settimane, ${name}`,
      intro: (orgName) =>
        `Ecco un rapido aggiornamento sui progressi di conformita di ${orgName}. La maggior parte dei team raggiunge il primo traguardo importante nelle settimane 3-4. E esattamente nei tempi — ecco su cosa concentrarsi ora.`,
      controlsDone: (done, total) =>
        `${done} controlli su ${total} affrontati finora.`,
      nudge:
        'Il percorso piu rapido verso il primo traguardo: assegnare tutte le attivita aperte, far accettare le politiche dal team e pianificare la prima revisione interna.',
      button: 'Visualizza il mio pannello di conformita',
      help: 'Domande? Risponda a questa e-mail o scriva a',
      signoff: 'Continui — e piu vicino di quanto pensi.',
    },
  },
};

export function getOnboardingEmailTranslations(
  locale: string = 'en',
): OnboardingEmailTranslations {
  const supported: OnboardingEmailLocale[] = ['en', 'de', 'fr', 'es', 'nl', 'it'];
  const key = supported.includes(locale as OnboardingEmailLocale)
    ? (locale as OnboardingEmailLocale)
    : 'en';
  return translations[key];
}
