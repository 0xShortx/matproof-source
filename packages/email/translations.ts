export type SupportedLocale = 'en' | 'de' | 'fr' | 'es' | 'nl' | 'it';

export interface EmailTranslations {
  policyNotification: {
    subject: string;
    heading: string;
    greeting: (name: string) => string;
    new: (policyName: string) => string;
    updated: (policyName: string) => string;
    reAcceptance: (policyName: string) => string;
    requiresReview: (orgName: string) => string;
    button: string;
    urlPrompt: string;
    intendedFor: string;
  };
  invite: {
    preview: string;
    heading: (orgName: string) => string;
    message: string;
    button: string;
    urlPrompt: string;
    intendedFor: string;
  };
  weeklyTaskDigest: {
    subject: (count: number) => string;
    heading: string;
    greeting: (name: string) => string;
    message: (count: number, orgName: string) => string;
    button: string;
    urlPrompt: string;
    intendedFor: string;
  };
  allPolicyNotification: {
    subject: string;
    heading: string;
    greeting: (name: string) => string;
    message: string;
    requiresReview: (orgName: string) => string;
    button: string;
    urlPrompt: string;
    intendedFor: string;
  };
  magicLink: {
    preview: string;
    heading: string;
    message: string;
    button: string;
    urlPrompt: string;
    intendedFor: string;
    spamWarning: string;
  };
  otp: {
    preview: string;
    heading: string;
    greeting: string;
    message: (otp: string) => string;
    warning: string;
    intendedFor: (expiryMinutes: number) => string;
  };
  findingNotification: {
    findingDetails: string;
    organization: string;
    task: string;
    type: string;
    status: string;
    button: string;
    urlPrompt: string;
    unsubscribe: string;
    managePreferences: string;
  };
  taskStatusChanged: {
    heading: string;
    greeting: (name: string) => string;
    message: (changedByName: string, taskTitle: string, oldStatus: string, newStatus: string, orgName: string) => string;
    button: string;
    urlPrompt: string;
    unsubscribe: string;
    managePreferences: string;
  };
  welcome: {
    subject: (orgName: string) => string;
    preview: (orgName: string) => string;
    heading: (name: string) => string;
    orgCreated: (orgName: string) => string;
    yourPlan: string;
    frameworks: string;
    nextSteps: string;
    step1: string;
    step2: string;
    step3: string;
    upgradeHint: string;
    resourcesHeading: string;
    resourceDocs: string;
    resourceArticles: string;
    resourceContact: string;
    bookDemo: string;
    bookDemoCta: string;
    button: string;
    help: string;
    signoff: string;
  };
  paymentFailed: {
    subject: (orgName: string) => string;
    preview: string;
    heading: (name: string) => string;
    body: (orgName: string, amount: string) => string;
    whatNext: string;
    step1: string;
    step2: string;
    cta: string;
    helpText: string;
    signoff: string;
  };
  subscriptionDeleted: {
    subject: (orgName: string) => string;
    preview: string;
    heading: (name: string) => string;
    bodyCustomer: (orgName: string) => string;
    bodyPaymentFailed: (orgName: string) => string;
    invitation: string;
    cta: string;
    helpText: string;
    signoff: string;
  };
  closureScheduled: {
    subject: (daysLeft: number) => string;
    preview: (orgName: string) => string;
    heading: (name: string) => string;
    body: (orgName: string, daysLeft: number, dateText: string) => string;
    changedMind: string;
    keepButton: string;
    exportText: string;
    signoff: string;
  };
  closureCancelled: {
    subject: (orgName: string) => string;
    preview: string;
    heading: (name: string) => string;
    body: (orgName: string) => string;
    note: string;
    signoff: string;
  };
  accountClosed: {
    subject: string;
    preview: string;
    heading: (name: string) => string;
    body: (orgName: string) => string;
    mistake: string;
    signoff: string;
  };
  planUpgrade: {
    subject: (planName: string) => string;
    preview: (planName: string) => string;
    heading: (name: string) => string;
    upgraded: (planName: string) => string;
    unlocked: string;
    button: string;
    help: string;
    signoff: string;
  };
  trialReminder: {
    subject: (daysLeft: number) => string;
    preview: (daysLeft: number) => string;
    heading: (name: string, daysLeft: number) => string;
    message: (daysLeft: number, planName: string) => string;
    setupSoFar: string;
    frameworks: (count: number) => string;
    controls: (count: number) => string;
    tasks: (count: number) => string;
    policies: (count: number) => string;
    chargeNotice: (planName: string) => string;
    button: string;
    help: string;
    signoff: string;
  };
}

const translations: Record<SupportedLocale, EmailTranslations> = {
  en: {
    policyNotification: {
      subject: 'Please review and accept this policy',
      heading: 'Please review and accept this policy',
      greeting: (name) => `Hi ${name},`,
      new: (policyName) => `The "${policyName}" policy has been created.`,
      updated: (policyName) => `The "${policyName}" policy has been updated.`,
      reAcceptance: (policyName) => `The "${policyName}" policy has been updated.`,
      requiresReview: (orgName) => `Your organization ${orgName} requires all employees to review and accept this policy.`,
      button: 'Review & Accept Policy',
      urlPrompt: 'or copy and paste this URL into your browser',
      intendedFor: 'This notification was intended for',
    },
    invite: {
      preview: "You've been invited to join Matproof",
      heading: (orgName) => `Join ${orgName} on Matproof`,
      message: "You've been invited to join your team on Matproof.",
      button: 'Get started',
      urlPrompt: 'or copy and paste this URL into your browser',
      intendedFor: 'this invitation was intended for',
    },
    weeklyTaskDigest: {
      subject: (count) => `You have ${count} pending task${count !== 1 ? 's' : ''} that are not yet completed`,
      heading: 'Weekly Task Reminder',
      greeting: (name) => `Hi ${name},`,
      message: (count, orgName) => `You have ${count} pending task${count !== 1 ? 's' : ''} that are not yet completed in ${orgName}:`,
      button: 'View All Tasks',
      urlPrompt: 'or copy and paste this URL into your browser',
      intendedFor: 'This notification was intended for',
    },
    allPolicyNotification: {
      subject: 'Please review and accept the policies',
      heading: 'Please review and accept the policies',
      greeting: (name) => `Hi ${name},`,
      message: 'All policies have been published and require your review.',
      requiresReview: (orgName) => `Your organization ${orgName} requires all employees to review and accept these policies.`,
      button: 'Review & Accept Policies',
      urlPrompt: 'or copy and paste this URL into your browser',
      intendedFor: 'This notification was intended for',
    },
    magicLink: {
      preview: 'Login Link for Matproof',
      heading: 'Your login link for Matproof',
      message: 'Your login link for Matproof',
      button: 'Login now',
      urlPrompt: 'or copy and paste this URL into your browser',
      intendedFor: 'this login link was intended for',
      spamWarning: "Can't find this email? Please check your spam or junk folder.",
    },
    otp: {
      preview: 'One-Time Password for Matproof',
      heading: 'Your one-time password for Matproof',
      greeting: 'Hey there,',
      message: (otp) => `Your one-time password for Matproof is: ${otp}. Please do not share this code with anyone.`,
      warning: 'If you did not request this password, you can safely ignore this email. For support, please reach out to your IT / Security department.',
      intendedFor: (expiryMinutes) => `This one time password was intended for {email} and expires in ${expiryMinutes} minutes.`,
    },
    findingNotification: {
      findingDetails: 'Finding Details',
      organization: 'Organization',
      task: 'Task',
      type: 'Type',
      status: 'Status',
      button: 'View Finding',
      urlPrompt: 'or copy and paste this URL into your browser:',
      unsubscribe: "Don't want to receive finding notifications?",
      managePreferences: 'Manage your email preferences',
    },
    taskStatusChanged: {
      heading: 'Task Status Updated',
      greeting: (name) => `Hello ${name},`,
      message: (changedByName, taskTitle, oldStatus, newStatus, orgName) =>
        `${changedByName} changed the status of task "${taskTitle}" from ${oldStatus} to ${newStatus} in ${orgName}.`,
      button: 'View Task',
      urlPrompt: 'or copy and paste this URL into your browser:',
      unsubscribe: "Don't want to receive task assignment notifications?",
      managePreferences: 'Manage your email preferences',
    },
    welcome: {
      subject: (orgName) => `Welcome to Matproof - ${orgName} is ready`,
      preview: (orgName) => `Your compliance workspace for ${orgName} is set up and ready to go.`,
      heading: (name) => `Welcome, ${name}!`,
      orgCreated: (orgName) => `Your compliance workspace for ${orgName} is live. We are now drafting policies, controls, and risk assessments tailored to your company. Most of it will be ready by the time you log back in.`,
      yourPlan: 'YOUR PLAN',
      frameworks: 'Frameworks',
      nextSteps: 'What to do first:',
      step1: '1. Open your dashboard. Your readiness score goes up as each policy is finished.',
      step2: '2. Close your top 3 tasks. They are quick and move the score the most.',
      step3: '3. Invite your team so they can sign policies and own their controls.',
      upgradeHint: 'You are on the Free plan. Upgrade anytime to unlock more frameworks, integrations, and team seats.',
      resourcesHeading: 'A few resources worth bookmarking:',
      resourceDocs: 'Matproof docs: setup guides, integrations, and how each framework maps',
      resourceArticles: 'Framework deep-dives on the blog (DORA, NIS2, ISO 27001, and more)',
      resourceContact: 'Glossary: every compliance term, plainly explained',
      bookDemo: 'Want a 20-minute walkthrough? I will show you the fastest way to get audit-ready.',
      bookDemoCta: 'Book a demo',
      button: 'Go to Dashboard',
      help: 'If anything is unclear or broken, just hit reply. I read every email myself.',
      signoff: 'Talk soon,\nMalte',
    },
    paymentFailed: {
      subject: (orgName) => `We could not charge your card for ${orgName}`,
      preview: 'A quick heads up: your latest Matproof charge did not go through.',
      heading: (name) => `Hey ${name}, your card just declined`,
      body: (orgName, amount) => `Stripe tried to charge €${amount} for ${orgName} and the card on file declined. It happens: an expired card, a wrong CVV, a bank fraud filter. Stripe will retry automatically over the next 2 weeks. If the card is no longer valid, please update it before then.`,
      whatNext: 'Two things you can do:',
      step1: '1. Open the billing page and update the card on file. It takes 30 seconds.',
      step2: '2. If you have decided to move on, no hard feelings. Just hit reply and let me know.',
      cta: 'Update card',
      helpText: 'If there is anything I can do to help, write back. I read every email myself.',
      signoff: 'Talk soon,\nMalte',
    },
    subscriptionDeleted: {
      subject: (orgName) => `Your Matproof subscription for ${orgName} has been canceled`,
      preview: 'Sad to see you go.',
      heading: (name) => `${name}, sad to see you go`,
      bodyCustomer: (orgName) => `Your Matproof subscription for ${orgName} has been canceled. The dashboard, policies, and progress you built are still there. One click brings it all back if you change your mind in the next 30 days.`,
      bodyPaymentFailed: (orgName) => `Your Matproof subscription for ${orgName} has been canceled because Stripe was unable to charge the card on file after multiple attempts. The dashboard, policies, and progress you built are still there. One click brings it all back as soon as you add a working card.`,
      invitation: 'Even if you have moved on for good, I would love to know what did not work. Reply with one sentence. It helps me build a better Matproof for the next team.',
      cta: 'Reactivate',
      helpText: 'No pressure. Just hit reply if there is anything I can do.',
      signoff: 'Talk soon,\nMalte',
    },
    closureScheduled: {
      subject: (daysLeft) => `Your Matproof account closes in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`,
      preview: (orgName) => `${orgName} is scheduled for deletion`,
      heading: (name) => `Hi ${name},`,
      body: (orgName, daysLeft, dateText) =>
        `You requested to close your Matproof account. Your workspace "${orgName}" and all of its data will be permanently deleted in ${daysLeft} day${daysLeft === 1 ? '' : 's'}, on ${dateText}.`,
      changedMind: 'Changed your mind? Click the button to keep your account — no questions asked.',
      keepButton: 'Keep my account',
      exportText: 'If you need to export your data first, reply to this email and we will help.',
      signoff: 'Best,\nMalte',
    },
    closureCancelled: {
      subject: (orgName) => `Welcome back — ${orgName} is staying`,
      preview: 'Your scheduled account closure has been cancelled.',
      heading: (name) => `Hi ${name},`,
      body: (orgName) => `Good to hear from you. Your Matproof account "${orgName}" is no longer scheduled for deletion.`,
      note: "Your subscription status hasn't changed — if you cancelled it earlier, you can resubscribe anytime from the Billing tab.",
      signoff: 'Best,\nMalte',
    },
    accountClosed: {
      subject: 'Your Matproof account has been closed',
      preview: 'Your data has been deleted as requested.',
      heading: (name) => `Hi ${name},`,
      body: (orgName) => `As scheduled, your Matproof account "${orgName}" and all of its data have now been permanently deleted. Your subscription is cancelled and you will not be charged again.`,
      mistake: 'If you closed your account by mistake, reply to this email — we keep some logs that may help, though most workspace data is unrecoverable.',
      signoff: 'Take care,\nMalte',
    },
    planUpgrade: {
      subject: (planName) => `You have been upgraded to ${planName}`,
      preview: (planName) => `Your Matproof plan has been upgraded to ${planName}. New features are now unlocked.`,
      heading: (name) => `Upgrade confirmed, ${name}!`,
      upgraded: (planName) => `Your Matproof plan has been upgraded to ${planName}. All new features are now active for your organization.`,
      unlocked: 'What is now unlocked:',
      button: 'Explore Your New Features',
      help: 'Questions about your new plan? Reply to this email or reach out at',
      signoff: 'Happy compliance!',
    },
    trialReminder: {
      subject: (daysLeft) => daysLeft <= 1 ? 'Your Matproof trial ends tomorrow' : `Your Matproof trial ends in ${daysLeft} days`,
      preview: (daysLeft) => daysLeft <= 1 ? 'Your subscription starts tomorrow - here is what you have set up so far.' : `${daysLeft} days left in your trial - here is what you have set up so far.`,
      heading: (name, daysLeft) => daysLeft <= 1 ? `${name}, your trial ends tomorrow` : `${name}, ${daysLeft} days left in your trial`,
      message: (daysLeft, planName) => daysLeft <= 1
        ? `Your 14-day free trial ends tomorrow. Your ${planName} subscription will start automatically and your card will be charged.`
        : `Your 14-day free trial ends in ${daysLeft} days. After that, your ${planName} subscription starts automatically.`,
      setupSoFar: 'What you have set up so far:',
      frameworks: (count) => `${count} compliance framework${count !== 1 ? 's' : ''} configured`,
      controls: (count) => `${count} control${count !== 1 ? 's' : ''} ready`,
      tasks: (count) => `${count} task${count !== 1 ? 's' : ''} created`,
      policies: (count) => `${count} polic${count !== 1 ? 'ies' : 'y'} in place`,
      chargeNotice: (planName) => `Your card on file will be charged for the ${planName} plan starting tomorrow. If you want to cancel, you can do so from your dashboard before then.`,
      button: 'Go to Dashboard',
      help: 'Questions? Reply to this email or reach out at',
      signoff: 'Happy compliance!',
    },
  },
  de: {
    policyNotification: {
      subject: 'Bitte prüfen und bestätigen Sie diese Richtlinie',
      heading: 'Bitte prüfen und bestätigen Sie diese Richtlinie',
      greeting: (name) => `Hallo ${name},`,
      new: (policyName) => `Die Richtlinie "${policyName}" wurde erstellt.`,
      updated: (policyName) => `Die Richtlinie "${policyName}" wurde aktualisiert.`,
      reAcceptance: (policyName) => `Die Richtlinie "${policyName}" wurde aktualisiert.`,
      requiresReview: (orgName) => `Ihre Organisation ${orgName} verlangt von allen Mitarbeitern, diese Richtlinie zu prüfen und zu bestätigen.`,
      button: 'Richtlinie prüfen & bestätigen',
      urlPrompt: 'oder kopieren Sie diese URL in Ihren Browser',
      intendedFor: 'Diese Benachrichtigung war vorgesehen für',
    },
    invite: {
      preview: 'Sie wurden zu MatProof eingeladen',
      heading: (orgName) => `Treten Sie ${orgName} auf MatProof bei`,
      message: 'Sie wurden eingeladen, Ihrem Team auf MatProof beizutreten.',
      button: 'Jetzt starten',
      urlPrompt: 'oder kopieren Sie diese URL in Ihren Browser',
      intendedFor: 'diese Einladung war vorgesehen für',
    },
    weeklyTaskDigest: {
      subject: (count) => `Sie haben ${count} ausstehende Aufgabe${count !== 1 ? 'n' : ''}, die noch nicht abgeschlossen ${count !== 1 ? 'sind' : 'ist'}`,
      heading: 'Wöchentliche Aufgabenerinnerung',
      greeting: (name) => `Hallo ${name},`,
      message: (count, orgName) => `Sie haben ${count} ausstehende Aufgabe${count !== 1 ? 'n' : ''}, die noch nicht abgeschlossen ${count !== 1 ? 'sind' : 'ist'} in ${orgName}:`,
      button: 'Alle Aufgaben anzeigen',
      urlPrompt: 'oder kopieren Sie diese URL in Ihren Browser',
      intendedFor: 'Diese Benachrichtigung war vorgesehen für',
    },
    allPolicyNotification: {
      subject: 'Bitte prüfen und bestätigen Sie die Richtlinien',
      heading: 'Bitte prüfen und bestätigen Sie die Richtlinien',
      greeting: (name) => `Hallo ${name},`,
      message: 'Alle Richtlinien wurden veröffentlicht und erfordern Ihre Prüfung.',
      requiresReview: (orgName) => `Ihre Organisation ${orgName} verlangt von allen Mitarbeitern, diese Richtlinien zu prüfen und zu bestätigen.`,
      button: 'Richtlinien prüfen & bestätigen',
      urlPrompt: 'oder kopieren Sie diese URL in Ihren Browser',
      intendedFor: 'Diese Benachrichtigung war vorgesehen für',
    },
    magicLink: {
      preview: 'Anmeldelink für MatProof',
      heading: 'Ihr Anmeldelink für MatProof',
      message: 'Ihr Anmeldelink für MatProof',
      button: 'Jetzt anmelden',
      urlPrompt: 'oder kopieren Sie diese URL in Ihren Browser',
      intendedFor: 'dieser Anmeldelink war vorgesehen für',
      spamWarning: 'Sie finden diese E-Mail nicht? Bitte schauen Sie in Ihrem Spam- oder Junk-Ordner nach.',
    },
    otp: {
      preview: 'Einmalpasswort für MatProof',
      heading: 'Ihr Einmalpasswort für MatProof',
      greeting: 'Guten Tag,',
      message: (otp) => `Ihr Einmalpasswort für MatProof lautet: ${otp}. Bitte teilen Sie diesen Code nicht mit anderen.`,
      warning: 'Falls Sie dieses Passwort nicht angefordert haben, können Sie diese E-Mail ignorieren. Für Unterstützung wenden Sie sich bitte an Ihre IT- / Sicherheitsabteilung.',
      intendedFor: (expiryMinutes) => `Dieses Einmalpasswort war vorgesehen für {email} und läuft in ${expiryMinutes} Minuten ab.`,
    },
    findingNotification: {
      findingDetails: 'Details zum Befund',
      organization: 'Organisation',
      task: 'Aufgabe',
      type: 'Typ',
      status: 'Status',
      button: 'Befund anzeigen',
      urlPrompt: 'oder kopieren Sie diese URL in Ihren Browser:',
      unsubscribe: 'Möchten Sie keine Befundbenachrichtigungen mehr erhalten?',
      managePreferences: 'E-Mail-Einstellungen verwalten',
    },
    taskStatusChanged: {
      heading: 'Aufgabenstatus aktualisiert',
      greeting: (name) => `Hallo ${name},`,
      message: (changedByName, taskTitle, oldStatus, newStatus, orgName) =>
        `${changedByName} hat den Status der Aufgabe „${taskTitle}" von ${oldStatus} auf ${newStatus} in ${orgName} geändert.`,
      button: 'Aufgabe anzeigen',
      urlPrompt: 'oder kopieren Sie diese URL in Ihren Browser:',
      unsubscribe: 'Möchten Sie keine Benachrichtigungen über Aufgabenzuweisungen mehr erhalten?',
      managePreferences: 'E-Mail-Einstellungen verwalten',
    },
    welcome: {
      subject: (orgName) => `Willkommen bei Matproof - ${orgName} ist bereit`,
      preview: (orgName) => `Ihr Compliance-Workspace für ${orgName} ist eingerichtet und einsatzbereit.`,
      heading: (name) => `Willkommen, ${name}!`,
      orgCreated: (orgName) => `Ihr Compliance-Workspace für ${orgName} ist live. Wir erstellen gerade Richtlinien, Kontrollen und Risikobewertungen, die auf Ihr Unternehmen zugeschnitten sind. Wenn Sie sich das nächste Mal einloggen, ist das meiste fertig.`,
      yourPlan: 'IHR PLAN',
      frameworks: 'Frameworks',
      nextSteps: 'Was Sie zuerst tun sollten:',
      step1: '1. Öffnen Sie Ihr Dashboard. Ihr Readiness-Score steigt mit jeder fertigen Richtlinie.',
      step2: '2. Erledigen Sie Ihre ersten 3 Aufgaben. Sie gehen schnell und bewegen den Score am stärksten.',
      step3: '3. Laden Sie Ihr Team ein, damit es Richtlinien unterzeichnet und Kontrollen übernimmt.',
      upgradeHint: 'Sie nutzen den Free-Plan. Mit einem Upgrade erhalten Sie jederzeit mehr Frameworks, Integrationen und Teamplätze.',
      resourcesHeading: 'Ein paar Links, die sich lohnen:',
      resourceDocs: 'Matproof-Doku: Setup-Guides, Integrationen und wie jedes Framework abgebildet wird',
      resourceArticles: 'Framework-Deep-Dives im Blog (DORA, NIS2, ISO 27001 und mehr)',
      resourceContact: 'Glossar: jeder Compliance-Begriff verständlich erklärt',
      bookDemo: 'Lust auf einen 20-minütigen Walkthrough? Ich zeige Ihnen den schnellsten Weg zur Audit-Reife.',
      bookDemoCta: 'Demo buchen',
      button: 'Zum Dashboard',
      help: 'Wenn etwas unklar ist oder nicht funktioniert, antworten Sie einfach auf diese E-Mail. Ich lese jede Nachricht selbst.',
      signoff: 'Bis bald,\nMalte',
    },
    paymentFailed: {
      subject: (orgName) => `Wir konnten Ihre Karte für ${orgName} nicht belasten`,
      preview: 'Kurze Info: Ihre letzte Matproof-Abbuchung ging nicht durch.',
      heading: (name) => `Hallo ${name}, Ihre Karte wurde gerade abgelehnt`,
      body: (orgName, amount) => `Stripe hat versucht, €${amount} für ${orgName} abzubuchen, aber die hinterlegte Karte wurde abgelehnt. Das passiert, zum Beispiel bei einer abgelaufenen Karte, einer falschen CVV oder dem Betrugsfilter der Bank. Stripe versucht es in den nächsten 2 Wochen automatisch erneut. Falls die Karte nicht mehr gültig ist, aktualisieren Sie sie bitte vorher.`,
      whatNext: 'Zwei Dinge, die Sie tun können:',
      step1: '1. Öffnen Sie die Billing-Seite und aktualisieren Sie die hinterlegte Karte. Das dauert 30 Sekunden.',
      step2: '2. Wenn Sie weitergezogen sind, ist das kein Problem. Antworten Sie einfach kurz.',
      cta: 'Karte aktualisieren',
      helpText: 'Wenn ich helfen kann, schreiben Sie mir. Ich lese jede E-Mail selbst.',
      signoff: 'Bis bald,\nMalte',
    },
    subscriptionDeleted: {
      subject: (orgName) => `Ihr Matproof-Abonnement für ${orgName} wurde gekündigt`,
      preview: 'Schade, dass Sie gehen.',
      heading: (name) => `${name}, schade, dass Sie gehen`,
      bodyCustomer: (orgName) => `Ihr Matproof-Abonnement für ${orgName} wurde gekündigt. Das Dashboard, die Richtlinien und Ihr Fortschritt bleiben erhalten. Ein Klick bringt alles zurück, falls Sie es sich in den nächsten 30 Tagen anders überlegen.`,
      bodyPaymentFailed: (orgName) => `Ihr Matproof-Abonnement für ${orgName} wurde gekündigt, weil Stripe die hinterlegte Karte nach mehreren Versuchen nicht belasten konnte. Das Dashboard, die Richtlinien und Ihr Fortschritt bleiben erhalten. Ein Klick bringt alles zurück, sobald Sie eine funktionierende Karte hinterlegen.`,
      invitation: 'Auch wenn Sie endgültig weitergezogen sind: Ich würde gerne wissen, was nicht funktioniert hat. Antworten Sie mit einem Satz. Das hilft mir, ein besseres Matproof für das nächste Team zu bauen.',
      cta: 'Reaktivieren',
      helpText: 'Kein Druck. Antworten Sie einfach, wenn ich helfen kann.',
      signoff: 'Bis bald,\nMalte',
    },
    closureScheduled: {
      subject: (daysLeft) => `Ihr Matproof-Konto wird in ${daysLeft} Tag${daysLeft === 1 ? '' : 'en'} geschlossen`,
      preview: (orgName) => `${orgName} ist zur Löschung vorgemerkt`,
      heading: (name) => `Hallo ${name},`,
      body: (orgName, daysLeft, dateText) =>
        `Sie haben die Schließung Ihres Matproof-Kontos beantragt. Ihr Arbeitsbereich "${orgName}" und alle Daten werden in ${daysLeft} Tag${daysLeft === 1 ? '' : 'en'} (am ${dateText}) endgültig gelöscht.`,
      changedMind: 'Sie haben es sich anders überlegt? Klicken Sie auf den Button, um Ihr Konto zu behalten.',
      keepButton: 'Konto behalten',
      exportText: 'Wenn Sie Ihre Daten zuvor exportieren möchten, antworten Sie auf diese E-Mail und wir helfen Ihnen.',
      signoff: 'Beste Grüße,\nMalte',
    },
    closureCancelled: {
      subject: (orgName) => `Willkommen zurück — ${orgName} bleibt`,
      preview: 'Ihre geplante Kontoschließung wurde abgebrochen.',
      heading: (name) => `Hallo ${name},`,
      body: (orgName) => `Schön, von Ihnen zu hören. Ihr Matproof-Konto "${orgName}" ist nicht mehr zur Löschung vorgemerkt.`,
      note: 'Ihr Abonnement-Status ist unverändert — falls Sie es zuvor gekündigt haben, können Sie es jederzeit über den Bereich Abrechnung reaktivieren.',
      signoff: 'Beste Grüße,\nMalte',
    },
    accountClosed: {
      subject: 'Ihr Matproof-Konto wurde geschlossen',
      preview: 'Ihre Daten wurden wie angefordert gelöscht.',
      heading: (name) => `Hallo ${name},`,
      body: (orgName) => `Wie geplant wurden Ihr Matproof-Konto "${orgName}" und alle zugehörigen Daten endgültig gelöscht. Ihr Abonnement ist gekündigt und Sie werden nicht erneut belastet.`,
      mistake: 'Falls Sie Ihr Konto versehentlich geschlossen haben, antworten Sie auf diese E-Mail — wir behalten einige Logs, die möglicherweise helfen können, der Großteil der Daten ist jedoch unwiederbringlich.',
      signoff: 'Alles Gute,\nMalte',
    },
    planUpgrade: {
      subject: (planName) => `Ihr Plan wurde auf ${planName} aktualisiert`,
      preview: (planName) => `Ihr Matproof-Plan wurde auf ${planName} aktualisiert. Neue Funktionen sind jetzt freigeschaltet.`,
      heading: (name) => `Upgrade bestätigt, ${name}!`,
      upgraded: (planName) => `Ihr Matproof-Plan wurde auf ${planName} aktualisiert. Alle neuen Funktionen sind jetzt für Ihre Organisation aktiv.`,
      unlocked: 'Was jetzt freigeschaltet ist:',
      button: 'Neue Funktionen entdecken',
      help: 'Fragen zu Ihrem neuen Plan? Antworten Sie auf diese E-Mail oder schreiben Sie an',
      signoff: 'Viel Erfolg mit Ihrer Compliance!',
    },
    trialReminder: {
      subject: (daysLeft) => daysLeft <= 1 ? 'Ihre Matproof-Testphase endet morgen' : `Ihre Matproof-Testphase endet in ${daysLeft} Tagen`,
      preview: (daysLeft) => daysLeft <= 1 ? 'Ihr Abonnement beginnt morgen - hier ist, was Sie bisher eingerichtet haben.' : `Noch ${daysLeft} Tage in Ihrer Testphase - hier ist, was Sie bisher eingerichtet haben.`,
      heading: (name, daysLeft) => daysLeft <= 1 ? `${name}, Ihre Testphase endet morgen` : `${name}, noch ${daysLeft} Tage in Ihrer Testphase`,
      message: (daysLeft, planName) => daysLeft <= 1
        ? `Ihre 14-tägige kostenlose Testphase endet morgen. Ihr ${planName}-Abonnement beginnt automatisch und Ihre Karte wird belastet.`
        : `Ihre 14-tägige kostenlose Testphase endet in ${daysLeft} Tagen. Danach beginnt Ihr ${planName}-Abonnement automatisch.`,
      setupSoFar: 'Was Sie bisher eingerichtet haben:',
      frameworks: (count) => `${count} Compliance-Framework${count !== 1 ? 's' : ''} konfiguriert`,
      controls: (count) => `${count} Kontrolle${count !== 1 ? 'n' : ''} bereit`,
      tasks: (count) => `${count} Aufgabe${count !== 1 ? 'n' : ''} erstellt`,
      policies: (count) => `${count} Richtlinie${count !== 1 ? 'n' : ''} eingerichtet`,
      chargeNotice: (planName) => `Ihre hinterlegte Karte wird ab morgen für den ${planName}-Plan belastet. Sie können vorher jederzeit über Ihr Dashboard kündigen.`,
      button: 'Zum Dashboard',
      help: 'Fragen? Antworten Sie auf diese E-Mail oder schreiben Sie an',
      signoff: 'Viel Erfolg mit Ihrer Compliance!',
    },
  },
  fr: {
    policyNotification: {
      subject: 'Veuillez consulter et accepter cette politique',
      heading: 'Veuillez consulter et accepter cette politique',
      greeting: (name) => `Bonjour ${name},`,
      new: (policyName) => `La politique "${policyName}" a ete creee.`,
      updated: (policyName) => `La politique "${policyName}" a ete mise a jour.`,
      reAcceptance: (policyName) => `La politique "${policyName}" a ete mise a jour.`,
      requiresReview: (orgName) => `Votre organisation ${orgName} exige que tous les employes consultent et acceptent cette politique.`,
      button: 'Consulter et accepter la politique',
      urlPrompt: 'ou copiez et collez cette URL dans votre navigateur',
      intendedFor: 'Cette notification etait destinee a',
    },
    invite: {
      preview: 'Vous avez ete invite a rejoindre Matproof',
      heading: (orgName) => `Rejoignez ${orgName} sur Matproof`,
      message: 'Vous avez ete invite a rejoindre votre equipe sur Matproof.',
      button: 'Commencer',
      urlPrompt: 'ou copiez et collez cette URL dans votre navigateur',
      intendedFor: 'cette invitation etait destinee a',
    },
    weeklyTaskDigest: {
      subject: (count) => `Vous avez ${count} tache${count !== 1 ? 's' : ''} en attente`,
      heading: 'Rappel hebdomadaire des taches',
      greeting: (name) => `Bonjour ${name},`,
      message: (count, orgName) => `Vous avez ${count} tache${count !== 1 ? 's' : ''} en attente dans ${orgName} :`,
      button: 'Voir toutes les taches',
      urlPrompt: 'ou copiez et collez cette URL dans votre navigateur',
      intendedFor: 'Cette notification etait destinee a',
    },
    allPolicyNotification: {
      subject: 'Veuillez consulter et accepter les politiques',
      heading: 'Veuillez consulter et accepter les politiques',
      greeting: (name) => `Bonjour ${name},`,
      message: 'Toutes les politiques ont ete publiees et necessitent votre examen.',
      requiresReview: (orgName) => `Votre organisation ${orgName} exige que tous les employes consultent et acceptent ces politiques.`,
      button: 'Consulter et accepter les politiques',
      urlPrompt: 'ou copiez et collez cette URL dans votre navigateur',
      intendedFor: 'Cette notification etait destinee a',
    },
    magicLink: {
      preview: 'Lien de connexion pour Matproof',
      heading: 'Votre lien de connexion pour Matproof',
      message: 'Votre lien de connexion pour Matproof',
      button: 'Se connecter',
      urlPrompt: 'ou copiez et collez cette URL dans votre navigateur',
      intendedFor: 'ce lien de connexion etait destine a',
      spamWarning: 'Vous ne trouvez pas cet e-mail ? Veuillez verifier votre dossier spam ou courrier indesirable.',
    },
    otp: {
      preview: 'Mot de passe a usage unique pour Matproof',
      heading: 'Votre mot de passe a usage unique pour Matproof',
      greeting: 'Bonjour,',
      message: (otp) => `Votre mot de passe a usage unique pour Matproof est : ${otp}. Veuillez ne pas partager ce code avec quiconque.`,
      warning: "Si vous n'avez pas demande ce mot de passe, vous pouvez ignorer cet e-mail en toute securite. Pour obtenir de l'aide, veuillez contacter votre service informatique ou securite.",
      intendedFor: (expiryMinutes) => `Ce mot de passe a usage unique etait destine a {email} et expire dans ${expiryMinutes} minutes.`,
    },
    findingNotification: {
      findingDetails: 'Details de la constatation',
      organization: 'Organisation',
      task: 'Tache',
      type: 'Type',
      status: 'Statut',
      button: 'Voir la constatation',
      urlPrompt: 'ou copiez et collez cette URL dans votre navigateur :',
      unsubscribe: 'Vous ne souhaitez plus recevoir de notifications de constatations ?',
      managePreferences: 'Gerer vos preferences e-mail',
    },
    taskStatusChanged: {
      heading: 'Statut de la tache mis a jour',
      greeting: (name) => `Bonjour ${name},`,
      message: (changedByName, taskTitle, oldStatus, newStatus, orgName) =>
        `${changedByName} a modifie le statut de la tache "${taskTitle}" de ${oldStatus} a ${newStatus} dans ${orgName}.`,
      button: 'Voir la tache',
      urlPrompt: 'ou copiez et collez cette URL dans votre navigateur :',
      unsubscribe: 'Vous ne souhaitez plus recevoir de notifications d\'attribution de taches ?',
      managePreferences: 'Gerer vos preferences e-mail',
    },
    welcome: {
      subject: (orgName) => `Bienvenue sur Matproof - ${orgName} est pret`,
      preview: (orgName) => `Votre espace de travail conformite pour ${orgName} est configure et pret a l'emploi.`,
      heading: (name) => `Bienvenue, ${name} !`,
      orgCreated: (orgName) => `Votre espace de travail conformite pour ${orgName} a ete cree. Notre IA genere deja vos politiques, controles et evaluations des risques sur mesure.`,
      yourPlan: 'VOTRE PLAN',
      frameworks: 'Referentiels',
      nextSteps: 'Voici la suite :',
      step1: '1. Vos politiques et controles generes par IA sont en cours de preparation (cela prend quelques minutes).',
      step2: '2. Consultez votre tableau de bord conformite pour voir votre niveau de preparation actuel.',
      step3: '3. Invitez les membres de votre equipe afin qu\'ils puissent accepter les politiques et accomplir les taches.',
      upgradeHint: 'Vous etes sur le plan gratuit. Passez a un plan superieur a tout moment pour debloquer plus de referentiels, d\'integrations et de sieges.',
      resourcesHeading: 'Quelques ressources a mettre en favoris :',
      resourceDocs: 'Documentation Matproof — guides de configuration, integrations et mapping des referentiels',
      resourceArticles: 'Articles de fond sur le blog (DORA, NIS2, ISO 27001 et plus)',
      resourceContact: 'Glossaire — chaque terme de conformite explique simplement',
      bookDemo: 'Envie d\'une demo de 20 minutes ? Je vous montre le chemin le plus rapide vers la conformite.',
      bookDemoCta: 'Reserver une demo',
      button: 'Acceder au tableau de bord',
      help: 'Et honnetement — repondez simplement a cet e-mail. Je lis chaque message moi-meme. Si quelque chose n\'est pas clair ou si vous voulez echanger une idee, ecrivez-moi.',
      signoff: 'A bientot,\nMalte',
    },
    paymentFailed: {
      subject: (orgName) => `Nous n'avons pas pu debiter votre carte pour ${orgName}`,
      preview: 'Petit avertissement — votre derniere facture Matproof n\'est pas passee.',
      heading: (name) => `Bonjour ${name}, votre carte vient d\'etre refusee`,
      body: (orgName, amount) => `Stripe a tente de debiter €${amount} pour ${orgName} et la carte enregistree a ete refusee. Cela arrive — carte expiree, mauvais CVV, filtre antifraude de la banque, etc. Stripe va reessayer automatiquement pendant ~2 semaines, mais si la carte n\'est plus valide, mieux vaut la mettre a jour avant.`,
      whatNext: 'Deux choses possibles :',
      step1: '1. Ouvrez la page de facturation et mettez a jour la carte enregistree — 30 secondes.',
      step2: '2. Si vous avez decide de partir, pas de souci — repondez-moi simplement.',
      cta: 'Mettre a jour la carte',
      helpText: 'Et honnetement — si je peux aider, ecrivez-moi. Je lis chaque e-mail moi-meme.',
      signoff: 'A bientot,\nMalte',
    },
    subscriptionDeleted: {
      subject: (orgName) => `Votre abonnement Matproof a ete annule — ${orgName}`,
      preview: 'Triste de vous voir partir.',
      heading: (name) => `${name}, triste de vous voir partir`,
      bodyCustomer: (orgName) => `Votre abonnement Matproof pour ${orgName} a ete annule. Le tableau de bord, les politiques et votre progression sont toujours la — fige — et un clic ramene tout si vous changez d\'avis dans les 30 prochains jours.`,
      bodyPaymentFailed: (orgName) => `Votre abonnement Matproof pour ${orgName} a ete annule car Stripe n\'a pas pu debiter la carte enregistree apres plusieurs tentatives. Le tableau de bord, les politiques et votre progression sont toujours la — fige — et un clic ramene tout des qu\'une carte fonctionnelle est ajoutee.`,
      invitation: 'Meme si vous etes parti pour de bon — j\'aimerais savoir ce qui n\'a pas marche. Repondez en une phrase. Cela m\'aide a construire un meilleur Matproof pour la prochaine equipe.',
      cta: 'Reactiver',
      helpText: 'Aucune pression. Repondez simplement si je peux aider.',
      signoff: 'A bientot,\nMalte',
    },
    // TODO: translate closure emails to fr — using EN placeholders for v1
    closureScheduled: {
      subject: (daysLeft) => `Your Matproof account closes in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`,
      preview: (orgName) => `${orgName} is scheduled for deletion`,
      heading: (name) => `Hi ${name},`,
      body: (orgName, daysLeft, dateText) =>
        `You requested to close your Matproof account. Your workspace "${orgName}" and all of its data will be permanently deleted in ${daysLeft} day${daysLeft === 1 ? '' : 's'}, on ${dateText}.`,
      changedMind: 'Changed your mind? Click the button to keep your account — no questions asked.',
      keepButton: 'Keep my account',
      exportText: 'If you need to export your data first, reply to this email and we will help.',
      signoff: 'Best,\nMalte',
    },
    closureCancelled: {
      subject: (orgName) => `Welcome back — ${orgName} is staying`,
      preview: 'Your scheduled account closure has been cancelled.',
      heading: (name) => `Hi ${name},`,
      body: (orgName) => `Good to hear from you. Your Matproof account "${orgName}" is no longer scheduled for deletion.`,
      note: "Your subscription status hasn't changed — if you cancelled it earlier, you can resubscribe anytime from the Billing tab.",
      signoff: 'Best,\nMalte',
    },
    accountClosed: {
      subject: 'Your Matproof account has been closed',
      preview: 'Your data has been deleted as requested.',
      heading: (name) => `Hi ${name},`,
      body: (orgName) => `As scheduled, your Matproof account "${orgName}" and all of its data have now been permanently deleted. Your subscription is cancelled and you will not be charged again.`,
      mistake: 'If you closed your account by mistake, reply to this email — we keep some logs that may help, though most workspace data is unrecoverable.',
      signoff: 'Take care,\nMalte',
    },
    planUpgrade: {
      subject: (planName) => `Votre plan a ete mis a niveau vers ${planName}`,
      preview: (planName) => `Votre plan Matproof a ete mis a niveau vers ${planName}. De nouvelles fonctionnalites sont desormais disponibles.`,
      heading: (name) => `Mise a niveau confirmee, ${name} !`,
      upgraded: (planName) => `Votre plan Matproof a ete mis a niveau vers ${planName}. Toutes les nouvelles fonctionnalites sont desormais actives pour votre organisation.`,
      unlocked: 'Ce qui est desormais disponible :',
      button: 'Decouvrir vos nouvelles fonctionnalites',
      help: 'Des questions sur votre nouveau plan ? Repondez a cet e-mail ou ecrivez-nous a',
      signoff: 'Bonne conformite !',
    },
    trialReminder: {
      subject: (daysLeft) => daysLeft <= 1 ? 'Votre essai Matproof se termine demain' : `Votre essai Matproof se termine dans ${daysLeft} jours`,
      preview: (daysLeft) => daysLeft <= 1 ? 'Votre abonnement commence demain - voici ce que vous avez configure.' : `Plus que ${daysLeft} jours d\'essai - voici ce que vous avez configure.`,
      heading: (name, daysLeft) => daysLeft <= 1 ? `${name}, votre essai se termine demain` : `${name}, plus que ${daysLeft} jours d'essai`,
      message: (daysLeft, planName) => daysLeft <= 1
        ? `Votre essai gratuit de 14 jours se termine demain. Votre abonnement ${planName} commencera automatiquement et votre carte sera debitee.`
        : `Votre essai gratuit de 14 jours se termine dans ${daysLeft} jours. Ensuite, votre abonnement ${planName} commencera automatiquement.`,
      setupSoFar: 'Ce que vous avez configure :',
      frameworks: (count) => `${count} cadre${count !== 1 ? 's' : ''} de conformite configure${count !== 1 ? 's' : ''}`,
      controls: (count) => `${count} controle${count !== 1 ? 's' : ''} pret${count !== 1 ? 's' : ''}`,
      tasks: (count) => `${count} tache${count !== 1 ? 's' : ''} creee${count !== 1 ? 's' : ''}`,
      policies: (count) => `${count} politique${count !== 1 ? 's' : ''} en place`,
      chargeNotice: (planName) => `Votre carte sera debitee pour le plan ${planName} a partir de demain. Vous pouvez annuler depuis votre tableau de bord avant cette date.`,
      button: 'Aller au tableau de bord',
      help: 'Des questions ? Repondez a cet e-mail ou ecrivez-nous a',
      signoff: 'Bonne conformite !',
    },
  },
  es: {
    policyNotification: {
      subject: 'Por favor, revise y acepte esta politica',
      heading: 'Por favor, revise y acepte esta politica',
      greeting: (name) => `Hola ${name},`,
      new: (policyName) => `La politica "${policyName}" ha sido creada.`,
      updated: (policyName) => `La politica "${policyName}" ha sido actualizada.`,
      reAcceptance: (policyName) => `La politica "${policyName}" ha sido actualizada.`,
      requiresReview: (orgName) => `Su organizacion ${orgName} requiere que todos los empleados revisen y acepten esta politica.`,
      button: 'Revisar y aceptar la politica',
      urlPrompt: 'o copie y pegue esta URL en su navegador',
      intendedFor: 'Esta notificacion estaba destinada a',
    },
    invite: {
      preview: 'Ha sido invitado a unirse a Matproof',
      heading: (orgName) => `Unase a ${orgName} en Matproof`,
      message: 'Ha sido invitado a unirse a su equipo en Matproof.',
      button: 'Comenzar',
      urlPrompt: 'o copie y pegue esta URL en su navegador',
      intendedFor: 'esta invitacion estaba destinada a',
    },
    weeklyTaskDigest: {
      subject: (count) => `Tiene ${count} tarea${count !== 1 ? 's' : ''} pendiente${count !== 1 ? 's' : ''}`,
      heading: 'Recordatorio semanal de tareas',
      greeting: (name) => `Hola ${name},`,
      message: (count, orgName) => `Tiene ${count} tarea${count !== 1 ? 's' : ''} pendiente${count !== 1 ? 's' : ''} en ${orgName}:`,
      button: 'Ver todas las tareas',
      urlPrompt: 'o copie y pegue esta URL en su navegador',
      intendedFor: 'Esta notificacion estaba destinada a',
    },
    allPolicyNotification: {
      subject: 'Por favor, revise y acepte las politicas',
      heading: 'Por favor, revise y acepte las politicas',
      greeting: (name) => `Hola ${name},`,
      message: 'Todas las politicas han sido publicadas y requieren su revision.',
      requiresReview: (orgName) => `Su organizacion ${orgName} requiere que todos los empleados revisen y acepten estas politicas.`,
      button: 'Revisar y aceptar las politicas',
      urlPrompt: 'o copie y pegue esta URL en su navegador',
      intendedFor: 'Esta notificacion estaba destinada a',
    },
    magicLink: {
      preview: 'Enlace de inicio de sesion para Matproof',
      heading: 'Su enlace de inicio de sesion para Matproof',
      message: 'Su enlace de inicio de sesion para Matproof',
      button: 'Iniciar sesion',
      urlPrompt: 'o copie y pegue esta URL en su navegador',
      intendedFor: 'este enlace de inicio de sesion estaba destinado a',
      spamWarning: 'No encuentra este correo? Por favor, revise su carpeta de spam o correo no deseado.',
    },
    otp: {
      preview: 'Contrasena de un solo uso para Matproof',
      heading: 'Su contrasena de un solo uso para Matproof',
      greeting: 'Buenos dias,',
      message: (otp) => `Su contrasena de un solo uso para Matproof es: ${otp}. Por favor, no comparta este codigo con nadie.`,
      warning: 'Si usted no solicito esta contrasena, puede ignorar este correo de forma segura. Para obtener ayuda, contacte a su departamento de TI o seguridad.',
      intendedFor: (expiryMinutes) => `Esta contrasena de un solo uso estaba destinada a {email} y expira en ${expiryMinutes} minutos.`,
    },
    findingNotification: {
      findingDetails: 'Detalles del hallazgo',
      organization: 'Organizacion',
      task: 'Tarea',
      type: 'Tipo',
      status: 'Estado',
      button: 'Ver hallazgo',
      urlPrompt: 'o copie y pegue esta URL en su navegador:',
      unsubscribe: 'No desea recibir notificaciones de hallazgos?',
      managePreferences: 'Gestionar sus preferencias de correo',
    },
    taskStatusChanged: {
      heading: 'Estado de la tarea actualizado',
      greeting: (name) => `Hola ${name},`,
      message: (changedByName, taskTitle, oldStatus, newStatus, orgName) =>
        `${changedByName} ha cambiado el estado de la tarea "${taskTitle}" de ${oldStatus} a ${newStatus} en ${orgName}.`,
      button: 'Ver tarea',
      urlPrompt: 'o copie y pegue esta URL en su navegador:',
      unsubscribe: 'No desea recibir notificaciones de asignacion de tareas?',
      managePreferences: 'Gestionar sus preferencias de correo',
    },
    welcome: {
      subject: (orgName) => `Bienvenido a Matproof - ${orgName} esta listo`,
      preview: (orgName) => `Su espacio de trabajo de cumplimiento para ${orgName} esta configurado y listo para usar.`,
      heading: (name) => `Bienvenido, ${name}!`,
      orgCreated: (orgName) => `Su espacio de trabajo de cumplimiento para ${orgName} ha sido creado. Nuestra IA ya esta generando sus politicas, controles y evaluaciones de riesgos personalizados.`,
      yourPlan: 'SU PLAN',
      frameworks: 'Marcos normativos',
      nextSteps: 'Estos son los siguientes pasos:',
      step1: '1. Sus politicas y controles generados por IA se estan preparando (esto tarda unos minutos).',
      step2: '2. Revise su panel de cumplimiento para ver su nivel de preparacion actual.',
      step3: '3. Invite a los miembros de su equipo para que puedan aceptar politicas y completar tareas.',
      upgradeHint: 'Esta en el plan gratuito. Actualice en cualquier momento para desbloquear mas marcos normativos, integraciones y puestos de equipo.',
      resourcesHeading: 'Algunos recursos que vale la pena guardar:',
      resourceDocs: 'Documentacion de Matproof — guias de configuracion, integraciones y mapeo de marcos',
      resourceArticles: 'Analisis profundos en el blog (DORA, NIS2, ISO 27001 y mas)',
      resourceContact: 'Glosario — cada termino de cumplimiento explicado en lenguaje claro',
      bookDemo: 'Quiere una demo de 20 minutos? Le muestro el camino mas rapido para estar listo para auditoria.',
      bookDemoCta: 'Reservar demo',
      button: 'Ir al panel de control',
      help: 'Y honestamente — solo responda a este correo. Yo leo cada mensaje. Si algo no esta claro o quiere intercambiar ideas, escribame.',
      signoff: 'Hasta pronto,\nMalte',
    },
    paymentFailed: {
      subject: (orgName) => `No pudimos cobrar su tarjeta para ${orgName}`,
      preview: 'Aviso rapido — su ultimo cargo de Matproof no se proceso.',
      heading: (name) => `Hola ${name}, su tarjeta acaba de ser rechazada`,
      body: (orgName, amount) => `Stripe intento cobrar €${amount} para ${orgName} y la tarjeta registrada fue rechazada. Pasa — tarjeta vencida, CVV incorrecto, filtro antifraude del banco, etc. Stripe reintentara automaticamente durante ~2 semanas, pero si la tarjeta ya no es valida, mejor actualizarla antes.`,
      whatNext: 'Dos opciones:',
      step1: '1. Abra la pagina de facturacion y actualice la tarjeta — 30 segundos.',
      step2: '2. Si decidio irse, sin problema — responda y aviseme.',
      cta: 'Actualizar tarjeta',
      helpText: 'Y honestamente — si puedo ayudar, escribame. Yo leo cada correo personalmente.',
      signoff: 'Hasta pronto,\nMalte',
    },
    subscriptionDeleted: {
      subject: (orgName) => `Su suscripcion de Matproof ha sido cancelada — ${orgName}`,
      preview: 'Lamentamos verlo partir.',
      heading: (name) => `${name}, lamentamos verlo partir`,
      bodyCustomer: (orgName) => `Su suscripcion de Matproof para ${orgName} ha sido cancelada. El panel, las politicas y su progreso siguen ahi — congelados — y un clic lo trae todo de vuelta si cambia de opinion en los proximos 30 dias.`,
      bodyPaymentFailed: (orgName) => `Su suscripcion de Matproof para ${orgName} ha sido cancelada porque Stripe no pudo cobrar la tarjeta registrada despues de varios intentos. El panel, las politicas y su progreso siguen ahi — congelados — y un clic lo trae todo de vuelta en cuanto agregue una tarjeta funcional.`,
      invitation: 'Incluso si se fue para siempre — me encantaria saber que no funciono. Responda con una frase. Me ayuda a construir un mejor Matproof para el proximo equipo.',
      cta: 'Reactivar',
      helpText: 'Sin presion. Solo responda si puedo ayudar en algo.',
      signoff: 'Hasta pronto,\nMalte',
    },
    // TODO: translate closure emails to es — using EN placeholders for v1
    closureScheduled: {
      subject: (daysLeft) => `Your Matproof account closes in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`,
      preview: (orgName) => `${orgName} is scheduled for deletion`,
      heading: (name) => `Hi ${name},`,
      body: (orgName, daysLeft, dateText) =>
        `You requested to close your Matproof account. Your workspace "${orgName}" and all of its data will be permanently deleted in ${daysLeft} day${daysLeft === 1 ? '' : 's'}, on ${dateText}.`,
      changedMind: 'Changed your mind? Click the button to keep your account — no questions asked.',
      keepButton: 'Keep my account',
      exportText: 'If you need to export your data first, reply to this email and we will help.',
      signoff: 'Best,\nMalte',
    },
    closureCancelled: {
      subject: (orgName) => `Welcome back — ${orgName} is staying`,
      preview: 'Your scheduled account closure has been cancelled.',
      heading: (name) => `Hi ${name},`,
      body: (orgName) => `Good to hear from you. Your Matproof account "${orgName}" is no longer scheduled for deletion.`,
      note: "Your subscription status hasn't changed — if you cancelled it earlier, you can resubscribe anytime from the Billing tab.",
      signoff: 'Best,\nMalte',
    },
    accountClosed: {
      subject: 'Your Matproof account has been closed',
      preview: 'Your data has been deleted as requested.',
      heading: (name) => `Hi ${name},`,
      body: (orgName) => `As scheduled, your Matproof account "${orgName}" and all of its data have now been permanently deleted. Your subscription is cancelled and you will not be charged again.`,
      mistake: 'If you closed your account by mistake, reply to this email — we keep some logs that may help, though most workspace data is unrecoverable.',
      signoff: 'Take care,\nMalte',
    },
    planUpgrade: {
      subject: (planName) => `Su plan ha sido actualizado a ${planName}`,
      preview: (planName) => `Su plan de Matproof ha sido actualizado a ${planName}. Las nuevas funcionalidades ya estan disponibles.`,
      heading: (name) => `Actualizacion confirmada, ${name}!`,
      upgraded: (planName) => `Su plan de Matproof ha sido actualizado a ${planName}. Todas las nuevas funcionalidades estan activas para su organizacion.`,
      unlocked: 'Lo que ahora esta disponible:',
      button: 'Explorar sus nuevas funcionalidades',
      help: 'Preguntas sobre su nuevo plan? Responda a este correo o escribanos a',
      signoff: 'Mucho exito con su cumplimiento!',
    },
    trialReminder: {
      subject: (daysLeft) => daysLeft <= 1 ? 'Su prueba de Matproof termina manana' : `Su prueba de Matproof termina en ${daysLeft} dias`,
      preview: (daysLeft) => daysLeft <= 1 ? 'Su suscripcion comienza manana - esto es lo que ha configurado.' : `Quedan ${daysLeft} dias de prueba - esto es lo que ha configurado.`,
      heading: (name, daysLeft) => daysLeft <= 1 ? `${name}, su prueba termina manana` : `${name}, quedan ${daysLeft} dias de prueba`,
      message: (daysLeft, planName) => daysLeft <= 1
        ? `Su prueba gratuita de 14 dias termina manana. Su suscripcion ${planName} comenzara automaticamente y se cargara su tarjeta.`
        : `Su prueba gratuita de 14 dias termina en ${daysLeft} dias. Despues, su suscripcion ${planName} comenzara automaticamente.`,
      setupSoFar: 'Lo que ha configurado hasta ahora:',
      frameworks: (count) => `${count} marco${count !== 1 ? 's' : ''} de cumplimiento configurado${count !== 1 ? 's' : ''}`,
      controls: (count) => `${count} control${count !== 1 ? 'es' : ''} listo${count !== 1 ? 's' : ''}`,
      tasks: (count) => `${count} tarea${count !== 1 ? 's' : ''} creada${count !== 1 ? 's' : ''}`,
      policies: (count) => `${count} politica${count !== 1 ? 's' : ''} en vigor`,
      chargeNotice: (planName) => `Su tarjeta sera cargada por el plan ${planName} a partir de manana. Puede cancelar desde su panel de control antes de esa fecha.`,
      button: 'Ir al panel de control',
      help: 'Preguntas? Responda a este correo o escribanos a',
      signoff: 'Mucho exito con su cumplimiento!',
    },
  },
  nl: {
    policyNotification: {
      subject: 'Gelieve dit beleid te beoordelen en te accepteren',
      heading: 'Gelieve dit beleid te beoordelen en te accepteren',
      greeting: (name) => `Beste ${name},`,
      new: (policyName) => `Het beleid "${policyName}" is aangemaakt.`,
      updated: (policyName) => `Het beleid "${policyName}" is bijgewerkt.`,
      reAcceptance: (policyName) => `Het beleid "${policyName}" is bijgewerkt.`,
      requiresReview: (orgName) => `Uw organisatie ${orgName} vereist dat alle medewerkers dit beleid beoordelen en accepteren.`,
      button: 'Beleid beoordelen en accepteren',
      urlPrompt: 'of kopieer en plak deze URL in uw browser',
      intendedFor: 'Deze melding was bestemd voor',
    },
    invite: {
      preview: 'U bent uitgenodigd om deel te nemen aan Matproof',
      heading: (orgName) => `Word lid van ${orgName} op Matproof`,
      message: 'U bent uitgenodigd om deel te nemen aan uw team op Matproof.',
      button: 'Aan de slag',
      urlPrompt: 'of kopieer en plak deze URL in uw browser',
      intendedFor: 'deze uitnodiging was bestemd voor',
    },
    weeklyTaskDigest: {
      subject: (count) => `U heeft ${count} openstaande ta${count !== 1 ? 'ken' : 'ak'}`,
      heading: 'Wekelijkse taakherinnering',
      greeting: (name) => `Beste ${name},`,
      message: (count, orgName) => `U heeft ${count} openstaande ta${count !== 1 ? 'ken' : 'ak'} in ${orgName}:`,
      button: 'Alle taken bekijken',
      urlPrompt: 'of kopieer en plak deze URL in uw browser',
      intendedFor: 'Deze melding was bestemd voor',
    },
    allPolicyNotification: {
      subject: 'Gelieve het beleid te beoordelen en te accepteren',
      heading: 'Gelieve het beleid te beoordelen en te accepteren',
      greeting: (name) => `Beste ${name},`,
      message: 'Alle beleidsregels zijn gepubliceerd en vereisen uw beoordeling.',
      requiresReview: (orgName) => `Uw organisatie ${orgName} vereist dat alle medewerkers deze beleidsregels beoordelen en accepteren.`,
      button: 'Beleid beoordelen en accepteren',
      urlPrompt: 'of kopieer en plak deze URL in uw browser',
      intendedFor: 'Deze melding was bestemd voor',
    },
    magicLink: {
      preview: 'Inloglink voor Matproof',
      heading: 'Uw inloglink voor Matproof',
      message: 'Uw inloglink voor Matproof',
      button: 'Nu inloggen',
      urlPrompt: 'of kopieer en plak deze URL in uw browser',
      intendedFor: 'deze inloglink was bestemd voor',
      spamWarning: 'Kunt u deze e-mail niet vinden? Controleer uw spam- of ongewenste-e-mailmap.',
    },
    otp: {
      preview: 'Eenmalig wachtwoord voor Matproof',
      heading: 'Uw eenmalig wachtwoord voor Matproof',
      greeting: 'Goedendag,',
      message: (otp) => `Uw eenmalig wachtwoord voor Matproof is: ${otp}. Deel deze code alstublieft met niemand.`,
      warning: 'Als u dit wachtwoord niet heeft aangevraagd, kunt u deze e-mail veilig negeren. Neem voor ondersteuning contact op met uw IT- of beveiligingsafdeling.',
      intendedFor: (expiryMinutes) => `Dit eenmalig wachtwoord was bestemd voor {email} en verloopt over ${expiryMinutes} minuten.`,
    },
    findingNotification: {
      findingDetails: 'Details van de bevinding',
      organization: 'Organisatie',
      task: 'Taak',
      type: 'Type',
      status: 'Status',
      button: 'Bevinding bekijken',
      urlPrompt: 'of kopieer en plak deze URL in uw browser:',
      unsubscribe: 'Wilt u geen meldingen over bevindingen meer ontvangen?',
      managePreferences: 'Uw e-mailvoorkeuren beheren',
    },
    taskStatusChanged: {
      heading: 'Taakstatus bijgewerkt',
      greeting: (name) => `Beste ${name},`,
      message: (changedByName, taskTitle, oldStatus, newStatus, orgName) =>
        `${changedByName} heeft de status van taak "${taskTitle}" gewijzigd van ${oldStatus} naar ${newStatus} in ${orgName}.`,
      button: 'Taak bekijken',
      urlPrompt: 'of kopieer en plak deze URL in uw browser:',
      unsubscribe: 'Wilt u geen meldingen over taaktoewijzingen meer ontvangen?',
      managePreferences: 'Uw e-mailvoorkeuren beheren',
    },
    welcome: {
      subject: (orgName) => `Welkom bij Matproof - ${orgName} is klaar`,
      preview: (orgName) => `Uw compliance-werkruimte voor ${orgName} is ingesteld en klaar voor gebruik.`,
      heading: (name) => `Welkom, ${name}!`,
      orgCreated: (orgName) => `Uw compliance-werkruimte voor ${orgName} is aangemaakt. Onze AI genereert al uw op maat gemaakte beleidsregels, maatregelen en risicobeoordelingen.`,
      yourPlan: 'UW PLAN',
      frameworks: 'Frameworks',
      nextSteps: 'Dit is wat er nu gebeurt:',
      step1: '1. Uw door AI gegenereerde beleidsregels en maatregelen worden voorbereid (dit duurt enkele minuten).',
      step2: '2. Bekijk uw compliance-dashboard om uw huidige gereedheidsgraad te zien.',
      step3: '3. Nodig uw teamleden uit zodat zij beleidsregels kunnen accepteren en taken kunnen voltooien.',
      upgradeHint: 'U gebruikt het gratis plan. Upgrade op elk moment voor meer frameworks, integraties en teamplaatsen.',
      resourcesHeading: 'Een paar bronnen om te bewaren:',
      resourceDocs: 'Matproof documentatie — setup-gidsen, integraties en framework-mappings',
      resourceArticles: 'Framework deep-dives op de blog (DORA, NIS2, ISO 27001 en meer)',
      resourceContact: 'Woordenlijst — elke compliance-term duidelijk uitgelegd',
      bookDemo: 'Zin in een demo van 20 minuten? Ik laat u de snelste weg naar audit-klaar zien.',
      bookDemoCta: 'Demo boeken',
      button: 'Naar het dashboard',
      help: 'Vragen? Beantwoord deze e-mail of neem contact op via',
      signoff: 'Tot snel,\nMalte',
    },
    paymentFailed: {
      subject: (orgName) => `Wij konden uw kaart niet belasten voor ${orgName}`,
      preview: 'Korte heads-up — uw laatste Matproof-betaling is niet gelukt.',
      heading: (name) => `Hallo ${name}, uw kaart werd zojuist geweigerd`,
      body: (orgName, amount) => `Stripe probeerde €${amount} af te schrijven voor ${orgName} en de kaart werd geweigerd. Gebeurt — verlopen kaart, verkeerde CVV, fraudefilter van de bank, etc. Stripe probeert het de komende ~2 weken automatisch opnieuw, maar als de kaart niet meer geldig is, kunt u die beter eerder bijwerken.`,
      whatNext: 'Twee opties:',
      step1: '1. Open de factureringspagina en werk de kaart bij — 30 seconden.',
      step2: '2. Als u verder bent gegaan, geen probleem — beantwoord deze e-mail en laat het me weten.',
      cta: 'Kaart bijwerken',
      helpText: 'En eerlijk — als ik kan helpen, schrijf me. Ik lees elke e-mail zelf.',
      signoff: 'Tot snel,\nMalte',
    },
    subscriptionDeleted: {
      subject: (orgName) => `Uw Matproof-abonnement is opgezegd — ${orgName}`,
      preview: 'Jammer dat u gaat.',
      heading: (name) => `${name}, jammer dat u gaat`,
      bodyCustomer: (orgName) => `Uw Matproof-abonnement voor ${orgName} is opgezegd. Het dashboard, de beleidsregels en uw voortgang zijn er nog — bevroren — en met een klik komt alles terug als u binnen 30 dagen van gedachten verandert.`,
      bodyPaymentFailed: (orgName) => `Uw Matproof-abonnement voor ${orgName} is opgezegd omdat Stripe de kaart na meerdere pogingen niet kon belasten. Het dashboard, de beleidsregels en uw voortgang zijn er nog — bevroren — en met een klik komt alles terug zodra u een werkende kaart toevoegt.`,
      invitation: 'Zelfs als u definitief verder bent — ik zou graag weten wat niet werkte. Antwoord met een zin. Het helpt me een beter Matproof te bouwen voor het volgende team.',
      cta: 'Reactiveren',
      helpText: 'Geen druk. Beantwoord gewoon als ik kan helpen.',
      signoff: 'Tot snel,\nMalte',
    },
    // TODO: translate closure emails to nl — using EN placeholders for v1
    closureScheduled: {
      subject: (daysLeft) => `Your Matproof account closes in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`,
      preview: (orgName) => `${orgName} is scheduled for deletion`,
      heading: (name) => `Hi ${name},`,
      body: (orgName, daysLeft, dateText) =>
        `You requested to close your Matproof account. Your workspace "${orgName}" and all of its data will be permanently deleted in ${daysLeft} day${daysLeft === 1 ? '' : 's'}, on ${dateText}.`,
      changedMind: 'Changed your mind? Click the button to keep your account — no questions asked.',
      keepButton: 'Keep my account',
      exportText: 'If you need to export your data first, reply to this email and we will help.',
      signoff: 'Best,\nMalte',
    },
    closureCancelled: {
      subject: (orgName) => `Welcome back — ${orgName} is staying`,
      preview: 'Your scheduled account closure has been cancelled.',
      heading: (name) => `Hi ${name},`,
      body: (orgName) => `Good to hear from you. Your Matproof account "${orgName}" is no longer scheduled for deletion.`,
      note: "Your subscription status hasn't changed — if you cancelled it earlier, you can resubscribe anytime from the Billing tab.",
      signoff: 'Best,\nMalte',
    },
    accountClosed: {
      subject: 'Your Matproof account has been closed',
      preview: 'Your data has been deleted as requested.',
      heading: (name) => `Hi ${name},`,
      body: (orgName) => `As scheduled, your Matproof account "${orgName}" and all of its data have now been permanently deleted. Your subscription is cancelled and you will not be charged again.`,
      mistake: 'If you closed your account by mistake, reply to this email — we keep some logs that may help, though most workspace data is unrecoverable.',
      signoff: 'Take care,\nMalte',
    },
    planUpgrade: {
      subject: (planName) => `Uw plan is geupgraded naar ${planName}`,
      preview: (planName) => `Uw Matproof-plan is geupgraded naar ${planName}. Nieuwe functies zijn nu beschikbaar.`,
      heading: (name) => `Upgrade bevestigd, ${name}!`,
      upgraded: (planName) => `Uw Matproof-plan is geupgraded naar ${planName}. Alle nieuwe functies zijn nu actief voor uw organisatie.`,
      unlocked: 'Wat nu beschikbaar is:',
      button: 'Ontdek uw nieuwe functies',
      help: 'Vragen over uw nieuwe plan? Beantwoord deze e-mail of neem contact op via',
      signoff: 'Veel succes met uw compliance!',
    },
    trialReminder: {
      subject: (daysLeft) => daysLeft <= 1 ? 'Uw Matproof-proefperiode eindigt morgen' : `Uw Matproof-proefperiode eindigt over ${daysLeft} dagen`,
      preview: (daysLeft) => daysLeft <= 1 ? 'Uw abonnement begint morgen - dit heeft u tot nu toe ingesteld.' : `Nog ${daysLeft} dagen proefperiode - dit heeft u tot nu toe ingesteld.`,
      heading: (name, daysLeft) => daysLeft <= 1 ? `${name}, uw proefperiode eindigt morgen` : `${name}, nog ${daysLeft} dagen proefperiode`,
      message: (daysLeft, planName) => daysLeft <= 1
        ? `Uw gratis proefperiode van 14 dagen eindigt morgen. Uw ${planName}-abonnement start automatisch en uw kaart wordt belast.`
        : `Uw gratis proefperiode van 14 dagen eindigt over ${daysLeft} dagen. Daarna start uw ${planName}-abonnement automatisch.`,
      setupSoFar: 'Wat u tot nu toe heeft ingesteld:',
      frameworks: (count) => `${count} compliance-framework${count !== 1 ? 's' : ''} geconfigureerd`,
      controls: (count) => `${count} controle${count !== 1 ? 's' : ''} gereed`,
      tasks: (count) => `${count} ta${count !== 1 ? 'ken' : 'ak'} aangemaakt`,
      policies: (count) => `${count} beleid${count !== 1 ? 'sregels' : ''} ingesteld`,
      chargeNotice: (planName) => `Uw kaart wordt morgen belast voor het ${planName}-plan. U kunt voor die tijd annuleren via uw dashboard.`,
      button: 'Naar dashboard',
      help: 'Vragen? Beantwoord deze e-mail of neem contact op via',
      signoff: 'Veel succes met uw compliance!',
    },
  },
  it: {
    policyNotification: {
      subject: 'La preghiamo di esaminare e accettare questa politica',
      heading: 'La preghiamo di esaminare e accettare questa politica',
      greeting: (name) => `Buongiorno ${name},`,
      new: (policyName) => `La politica "${policyName}" e stata creata.`,
      updated: (policyName) => `La politica "${policyName}" e stata aggiornata.`,
      reAcceptance: (policyName) => `La politica "${policyName}" e stata aggiornata.`,
      requiresReview: (orgName) => `La Sua organizzazione ${orgName} richiede che tutti i dipendenti esaminino e accettino questa politica.`,
      button: 'Esaminare e accettare la politica',
      urlPrompt: 'oppure copi e incolli questo URL nel Suo browser',
      intendedFor: 'Questa notifica era destinata a',
    },
    invite: {
      preview: 'E stato invitato a unirsi a Matproof',
      heading: (orgName) => `Si unisca a ${orgName} su Matproof`,
      message: 'E stato invitato a unirsi al Suo team su Matproof.',
      button: 'Iniziare',
      urlPrompt: 'oppure copi e incolli questo URL nel Suo browser',
      intendedFor: 'questo invito era destinato a',
    },
    weeklyTaskDigest: {
      subject: (count) => `Ha ${count} attivita in sospeso`,
      heading: 'Promemoria settimanale delle attivita',
      greeting: (name) => `Buongiorno ${name},`,
      message: (count, orgName) => `Ha ${count} attivita in sospeso in ${orgName}:`,
      button: 'Visualizza tutte le attivita',
      urlPrompt: 'oppure copi e incolli questo URL nel Suo browser',
      intendedFor: 'Questa notifica era destinata a',
    },
    allPolicyNotification: {
      subject: 'La preghiamo di esaminare e accettare le politiche',
      heading: 'La preghiamo di esaminare e accettare le politiche',
      greeting: (name) => `Buongiorno ${name},`,
      message: 'Tutte le politiche sono state pubblicate e richiedono la Sua revisione.',
      requiresReview: (orgName) => `La Sua organizzazione ${orgName} richiede che tutti i dipendenti esaminino e accettino queste politiche.`,
      button: 'Esaminare e accettare le politiche',
      urlPrompt: 'oppure copi e incolli questo URL nel Suo browser',
      intendedFor: 'Questa notifica era destinata a',
    },
    magicLink: {
      preview: 'Link di accesso per Matproof',
      heading: 'Il Suo link di accesso per Matproof',
      message: 'Il Suo link di accesso per Matproof',
      button: 'Accedi ora',
      urlPrompt: 'oppure copi e incolli questo URL nel Suo browser',
      intendedFor: 'questo link di accesso era destinato a',
      spamWarning: 'Non trova questa e-mail? Controlli la cartella spam o posta indesiderata.',
    },
    otp: {
      preview: 'Password monouso per Matproof',
      heading: 'La Sua password monouso per Matproof',
      greeting: 'Buongiorno,',
      message: (otp) => `La Sua password monouso per Matproof e: ${otp}. La preghiamo di non condividere questo codice con nessuno.`,
      warning: 'Se non ha richiesto questa password, puo ignorare questa e-mail in tutta sicurezza. Per assistenza, contatti il Suo reparto IT o sicurezza.',
      intendedFor: (expiryMinutes) => `Questa password monouso era destinata a {email} e scade tra ${expiryMinutes} minuti.`,
    },
    findingNotification: {
      findingDetails: 'Dettagli della constatazione',
      organization: 'Organizzazione',
      task: 'Attivita',
      type: 'Tipo',
      status: 'Stato',
      button: 'Visualizza constatazione',
      urlPrompt: 'oppure copi e incolli questo URL nel Suo browser:',
      unsubscribe: 'Non desidera piu ricevere notifiche sulle constatazioni?',
      managePreferences: 'Gestisca le Sue preferenze e-mail',
    },
    taskStatusChanged: {
      heading: 'Stato dell\'attivita aggiornato',
      greeting: (name) => `Buongiorno ${name},`,
      message: (changedByName, taskTitle, oldStatus, newStatus, orgName) =>
        `${changedByName} ha modificato lo stato dell'attivita "${taskTitle}" da ${oldStatus} a ${newStatus} in ${orgName}.`,
      button: 'Visualizza attivita',
      urlPrompt: 'oppure copi e incolli questo URL nel Suo browser:',
      unsubscribe: 'Non desidera piu ricevere notifiche di assegnazione attivita?',
      managePreferences: 'Gestisca le Sue preferenze e-mail',
    },
    welcome: {
      subject: (orgName) => `Benvenuto su Matproof - ${orgName} e pronto`,
      preview: (orgName) => `Il Suo spazio di lavoro per la conformita di ${orgName} e configurato e pronto all'uso.`,
      heading: (name) => `Benvenuto, ${name}!`,
      orgCreated: (orgName) => `Il Suo spazio di lavoro per la conformita di ${orgName} e stato creato. La nostra IA sta gia generando le Sue politiche, controlli e valutazioni dei rischi personalizzati.`,
      yourPlan: 'IL SUO PIANO',
      frameworks: 'Framework',
      nextSteps: 'Ecco cosa succede ora:',
      step1: '1. Le Sue politiche e controlli generati dall\'IA sono in fase di preparazione (ci vogliono alcuni minuti).',
      step2: '2. Consulti il Suo pannello di conformita per vedere il Suo attuale livello di preparazione.',
      step3: '3. Inviti i membri del Suo team affinche possano accettare le politiche e completare le attivita.',
      upgradeHint: 'Sta utilizzando il piano gratuito. Effettui l\'upgrade in qualsiasi momento per sbloccare piu framework, integrazioni e posti nel team.',
      resourcesHeading: 'Qualche risorsa da salvare:',
      resourceDocs: 'Documentazione Matproof — guide di setup, integrazioni e mappatura dei framework',
      resourceArticles: 'Approfondimenti sul blog (DORA, NIS2, ISO 27001 e altri)',
      resourceContact: 'Glossario — ogni termine di conformita spiegato in modo semplice',
      bookDemo: 'Vuole una demo di 20 minuti? Le mostro il percorso piu rapido per essere pronti all\'audit.',
      bookDemoCta: 'Prenota una demo',
      button: 'Vai al pannello di controllo',
      help: 'E onestamente — risponda semplicemente a questa e-mail. Leggo ogni messaggio personalmente. Se qualcosa non e chiaro o vuole confrontarsi su un\'idea, mi scriva.',
      signoff: 'A presto,\nMalte',
    },
    paymentFailed: {
      subject: (orgName) => `Non siamo riusciti ad addebitare la Sua carta per ${orgName}`,
      preview: 'Solo un avviso — l\'ultimo addebito Matproof non e andato a buon fine.',
      heading: (name) => `Salve ${name}, la Sua carta e stata appena rifiutata`,
      body: (orgName, amount) => `Stripe ha provato ad addebitare €${amount} per ${orgName} e la carta registrata e stata rifiutata. Succede — carta scaduta, CVV errato, filtro antifrode della banca, etc. Stripe riprovera automaticamente nelle prossime ~2 settimane, ma se la carta non e piu valida e meglio aggiornarla prima.`,
      whatNext: 'Due cose che puo fare:',
      step1: '1. Apra la pagina di fatturazione e aggiorni la carta — 30 secondi.',
      step2: '2. Se ha deciso di andare avanti, nessun problema — risponda e me lo faccia sapere.',
      cta: 'Aggiorna carta',
      helpText: 'E onestamente — se posso aiutare, mi scriva. Leggo ogni e-mail personalmente.',
      signoff: 'A presto,\nMalte',
    },
    subscriptionDeleted: {
      subject: (orgName) => `Il Suo abbonamento Matproof e stato annullato — ${orgName}`,
      preview: 'Ci dispiace vederLa andare via.',
      heading: (name) => `${name}, ci dispiace vederLa andare via`,
      bodyCustomer: (orgName) => `Il Suo abbonamento Matproof per ${orgName} e stato annullato. Il pannello, le politiche e i Suoi progressi sono ancora li — congelati — e un clic riporta tutto indietro se cambia idea nei prossimi 30 giorni.`,
      bodyPaymentFailed: (orgName) => `Il Suo abbonamento Matproof per ${orgName} e stato annullato perche Stripe non e riuscita ad addebitare la carta registrata dopo diversi tentativi. Il pannello, le politiche e i Suoi progressi sono ancora li — congelati — e un clic riporta tutto indietro non appena aggiunge una carta funzionante.`,
      invitation: 'Anche se ha deciso definitivamente — mi piacerebbe sapere cosa non ha funzionato. Risponda con una frase. Mi aiuta a costruire un Matproof migliore per il prossimo team.',
      cta: 'Riattiva',
      helpText: 'Nessuna pressione. Risponda semplicemente se posso aiutare.',
      signoff: 'A presto,\nMalte',
    },
    // TODO: translate closure emails to it — using EN placeholders for v1
    closureScheduled: {
      subject: (daysLeft) => `Your Matproof account closes in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`,
      preview: (orgName) => `${orgName} is scheduled for deletion`,
      heading: (name) => `Hi ${name},`,
      body: (orgName, daysLeft, dateText) =>
        `You requested to close your Matproof account. Your workspace "${orgName}" and all of its data will be permanently deleted in ${daysLeft} day${daysLeft === 1 ? '' : 's'}, on ${dateText}.`,
      changedMind: 'Changed your mind? Click the button to keep your account — no questions asked.',
      keepButton: 'Keep my account',
      exportText: 'If you need to export your data first, reply to this email and we will help.',
      signoff: 'Best,\nMalte',
    },
    closureCancelled: {
      subject: (orgName) => `Welcome back — ${orgName} is staying`,
      preview: 'Your scheduled account closure has been cancelled.',
      heading: (name) => `Hi ${name},`,
      body: (orgName) => `Good to hear from you. Your Matproof account "${orgName}" is no longer scheduled for deletion.`,
      note: "Your subscription status hasn't changed — if you cancelled it earlier, you can resubscribe anytime from the Billing tab.",
      signoff: 'Best,\nMalte',
    },
    accountClosed: {
      subject: 'Your Matproof account has been closed',
      preview: 'Your data has been deleted as requested.',
      heading: (name) => `Hi ${name},`,
      body: (orgName) => `As scheduled, your Matproof account "${orgName}" and all of its data have now been permanently deleted. Your subscription is cancelled and you will not be charged again.`,
      mistake: 'If you closed your account by mistake, reply to this email — we keep some logs that may help, though most workspace data is unrecoverable.',
      signoff: 'Take care,\nMalte',
    },
    planUpgrade: {
      subject: (planName) => `Il Suo piano e stato aggiornato a ${planName}`,
      preview: (planName) => `Il Suo piano Matproof e stato aggiornato a ${planName}. Le nuove funzionalita sono ora disponibili.`,
      heading: (name) => `Upgrade confermato, ${name}!`,
      upgraded: (planName) => `Il Suo piano Matproof e stato aggiornato a ${planName}. Tutte le nuove funzionalita sono ora attive per la Sua organizzazione.`,
      unlocked: 'Cosa e ora disponibile:',
      button: 'Scopra le Sue nuove funzionalita',
      help: 'Domande sul Suo nuovo piano? Risponda a questa e-mail o scriva a',
      signoff: 'Buona conformita!',
    },
    trialReminder: {
      subject: (daysLeft) => daysLeft <= 1 ? 'Il Suo periodo di prova Matproof termina domani' : `Il Suo periodo di prova Matproof termina tra ${daysLeft} giorni`,
      preview: (daysLeft) => daysLeft <= 1 ? 'Il Suo abbonamento inizia domani - ecco cosa ha configurato finora.' : `Ancora ${daysLeft} giorni di prova - ecco cosa ha configurato finora.`,
      heading: (name, daysLeft) => daysLeft <= 1 ? `${name}, il Suo periodo di prova termina domani` : `${name}, ancora ${daysLeft} giorni di prova`,
      message: (daysLeft, planName) => daysLeft <= 1
        ? `Il Suo periodo di prova gratuito di 14 giorni termina domani. Il Suo abbonamento ${planName} iniziera automaticamente e la Sua carta verra addebitata.`
        : `Il Suo periodo di prova gratuito di 14 giorni termina tra ${daysLeft} giorni. Successivamente, il Suo abbonamento ${planName} iniziera automaticamente.`,
      setupSoFar: 'Cosa ha configurato finora:',
      frameworks: (count) => `${count} framework di conformita configurat${count !== 1 ? 'i' : 'o'}`,
      controls: (count) => `${count} controll${count !== 1 ? 'i' : 'o'} pront${count !== 1 ? 'i' : 'o'}`,
      tasks: (count) => `${count} attivita creat${count !== 1 ? 'e' : 'a'}`,
      policies: (count) => `${count} polic${count !== 1 ? 'y' : 'y'} in vigore`,
      chargeNotice: (planName) => `La Sua carta verra addebitata per il piano ${planName} a partire da domani. Puo annullare dal Suo dashboard prima di tale data.`,
      button: 'Vai alla dashboard',
      help: 'Domande? Risponda a questa e-mail o scriva a',
      signoff: 'Buona conformita!',
    },
  },
};

export function getEmailTranslations(locale: SupportedLocale = 'en'): EmailTranslations {
  return translations[locale] || translations.en;
}
