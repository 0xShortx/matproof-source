import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';

const LOCALE_GREETINGS: Record<string, string> = {
  en: 'Hi',
  de: 'Hallo',
  fr: 'Bonjour',
  es: 'Hola',
  nl: 'Hallo',
  it: 'Ciao',
};

const LOCALE_NUDGES: Record<string, (ctx: NudgeContext) => string> = {
  en: ({ firstName, orgName, frameworkNames, taskCount, memberCount }) => {
    const frameworks = frameworkNames.length > 0 ? frameworkNames.join(' and ') : 'your compliance framework';
    const taskLine = taskCount > 0
      ? `You have **${taskCount} tasks** ready to assign.`
      : 'Your controls and policies have been generated.';
    const teamLine = memberCount <= 1
      ? 'You are the only member so far — consider inviting your IT lead or CISO.'
      : '';
    return [
      `Hi **${firstName}**! I can see ${orgName} is working on **${frameworks}** compliance.`,
      taskLine,
      teamLine,
      `Ask me anything — *"What are my highest-priority DORA requirements?"*, *"Show my compliance status"*, or *"What does Article 11 require?"* — and I will walk you through it.`,
    ].filter(Boolean).join(' ');
  },
  de: ({ firstName, orgName, frameworkNames, taskCount, memberCount }) => {
    const frameworks = frameworkNames.length > 0 ? frameworkNames.join(' und ') : 'Ihrem Compliance-Framework';
    const taskLine = taskCount > 0
      ? `Sie haben **${taskCount} Aufgaben**, die noch zugewiesen werden muessen.`
      : 'Ihre Kontrollen und Richtlinien wurden bereits generiert.';
    const teamLine = memberCount <= 1
      ? 'Sie sind bisher das einzige Mitglied — laden Sie Ihren IT-Leiter oder CISO ein.'
      : '';
    return [
      `Hallo **${firstName}**! Ich sehe, dass ${orgName} an der **${frameworks}**-Compliance arbeitet.`,
      taskLine,
      teamLine,
      `Stellen Sie mir beliebige Fragen — *"Was sind meine wichtigsten DORA-Anforderungen?"*, *"Zeig mir meinen Compliance-Status"* oder *"Was verlangt Artikel 11?"* — ich helfe Ihnen dabei.`,
    ].filter(Boolean).join(' ');
  },
  fr: ({ firstName, orgName, frameworkNames, taskCount, memberCount }) => {
    const frameworks = frameworkNames.length > 0 ? frameworkNames.join(' et ') : 'votre referentiel de conformite';
    const taskLine = taskCount > 0
      ? `Vous avez **${taskCount} taches** a attribuer.`
      : 'Vos controles et politiques ont ete generes.';
    const teamLine = memberCount <= 1
      ? 'Vous etes le seul membre pour l\'instant — pensez a inviter votre responsable IT ou RSSI.'
      : '';
    return [
      `Bonjour **${firstName}** ! Je vois que ${orgName} travaille sur la conformite **${frameworks}**.`,
      taskLine,
      teamLine,
      `Posez-moi n'importe quelle question — *"Quelles sont mes priorites DORA ?"*, *"Montrez mon statut de conformite"* ou *"Qu'exige l'article 11 ?"* — je vous guide.`,
    ].filter(Boolean).join(' ');
  },
  es: ({ firstName, orgName, frameworkNames, taskCount, memberCount }) => {
    const frameworks = frameworkNames.length > 0 ? frameworkNames.join(' y ') : 'su marco de cumplimiento';
    const taskLine = taskCount > 0
      ? `Tiene **${taskCount} tareas** listas para asignar.`
      : 'Sus controles y politicas han sido generados.';
    const teamLine = memberCount <= 1
      ? 'Es el unico miembro por ahora — considere invitar a su responsable de TI o CISO.'
      : '';
    return [
      `Hola **${firstName}**! Veo que ${orgName} esta trabajando en el cumplimiento de **${frameworks}**.`,
      taskLine,
      teamLine,
      `Pregunte lo que quiera — *"Cuales son mis requisitos DORA prioritarios?"*, *"Muestra mi estado de cumplimiento"* o *"Que exige el articulo 11?"* — le guiare.`,
    ].filter(Boolean).join(' ');
  },
  nl: ({ firstName, orgName, frameworkNames, taskCount, memberCount }) => {
    const frameworks = frameworkNames.length > 0 ? frameworkNames.join(' en ') : 'uw compliance-framework';
    const taskLine = taskCount > 0
      ? `U heeft **${taskCount} taken** klaar om toe te wijzen.`
      : 'Uw maatregelen en beleid zijn gegenereerd.';
    const teamLine = memberCount <= 1
      ? 'U bent vooralsnog het enige lid — overweeg uw IT-verantwoordelijke of CISO uit te nodigen.'
      : '';
    return [
      `Hallo **${firstName}**! Ik zie dat ${orgName} werkt aan **${frameworks}**-compliance.`,
      taskLine,
      teamLine,
      `Stel me gerust vragen — *"Wat zijn mijn prioriteiten voor DORA?"*, *"Toon mijn compliance-status"* of *"Wat vereist artikel 11?"* — ik begeleid u.`,
    ].filter(Boolean).join(' ');
  },
  it: ({ firstName, orgName, frameworkNames, taskCount, memberCount }) => {
    const frameworks = frameworkNames.length > 0 ? frameworkNames.join(' e ') : 'il suo framework di conformita';
    const taskLine = taskCount > 0
      ? `Ha **${taskCount} attivita** pronte da assegnare.`
      : 'I suoi controlli e le sue politiche sono stati generati.';
    const teamLine = memberCount <= 1
      ? 'E l\'unico membro finora — consideri di invitare il suo responsabile IT o CISO.'
      : '';
    return [
      `Ciao **${firstName}**! Vedo che ${orgName} sta lavorando sulla conformita **${frameworks}**.`,
      taskLine,
      teamLine,
      `Mi faccia qualsiasi domanda — *"Quali sono i miei requisiti DORA prioritari?"*, *"Mostra il mio stato di conformita"* o *"Cosa richiede l'articolo 11?"* — la guidero.`,
    ].filter(Boolean).join(' ');
  },
};

interface NudgeContext {
  firstName: string;
  orgName: string;
  frameworkNames: string[];
  taskCount: number;
  memberCount: number;
}

/**
 * GET /api/chat/welcome-nudge
 *
 * Returns a personalised opening message for the AI assistant when the user
 * opens the chat for the first time (empty history). The message is generated
 * from org state — no LLM call needed, so it is instant.
 */
export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return new Response('Unauthorized', { status: 401 });

  const organizationId = session.session.activeOrganizationId;
  if (!organizationId) return NextResponse.json({ message: null });

  const member = await db.member.findFirst({
    where: { userId: session.user.id, organizationId, deactivated: false },
    select: { id: true },
  });
  if (!member) return new Response('Unauthorized', { status: 401 });

  const org = await db.organization.findUnique({
    where: { id: organizationId },
    select: {
      name: true,
      locale: true,
      frameworkInstances: {
        select: { framework: { select: { name: true } } },
        take: 3,
      },
      _count: { select: { tasks: true, members: true } },
    },
  });

  if (!org) return NextResponse.json({ message: null });

  const locale = org.locale ?? 'en';
  const firstName = session.user.name?.split(' ')[0] || LOCALE_GREETINGS[locale] || 'Hi';
  const frameworkNames = org.frameworkInstances.map((fi) => fi.framework?.name).filter(Boolean) as string[];

  const ctx: NudgeContext = {
    firstName,
    orgName: org.name,
    frameworkNames,
    taskCount: org._count.tasks,
    memberCount: org._count.members,
  };

  const nudgeFn = LOCALE_NUDGES[locale] ?? LOCALE_NUDGES.en;
  const message = nudgeFn(ctx);

  return NextResponse.json({ message });
}
