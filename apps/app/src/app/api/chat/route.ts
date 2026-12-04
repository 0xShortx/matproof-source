import { tools } from '@/data/tools';
import { consumeDemoAiMessage, DEMO_AI_MESSAGE_CAP } from '@/lib/demo-guard';
import { env } from '@/env.mjs';
import { auth } from '@/utils/auth';
import { openai } from '@ai-sdk/openai';
import { model as aiModel } from '@matproof/ai';
import { resolveAiRouting } from '@matproof/db';
import { db } from '@db/server';
import { getChecklist } from '@/lib/getting-started/get-checklist-data';
import { type UIMessage, convertToModelMessages, streamText } from 'ai';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';

export const maxDuration = 30;

export async function POST(req: Request) {
  if (!env.OPENAI_API_KEY) {
    return NextResponse.json({ error: 'No API key provided.' }, { status: 500 });
  }

  const { messages }: { messages: UIMessage[] } = await req.json();

  const requestHeaders = await headers();
  const session = await auth.api.getSession({
    headers: requestHeaders,
  });

  if (!session?.user) {
    return new Response('Unauthorized', { status: 401 });
  }

  // The client (src/components/ai/chat.tsx) passes the active orgId from the
  // URL as `X-Organization-Id`. Prefer that over `session.activeOrganizationId`
  // which can drift when the session sync in `[orgId]/layout.tsx` fails
  // silently. Fall back to the session value for callers that don't set the
  // header (none today, but defensive).
  const organizationId =
    requestHeaders.get('x-organization-id') || session.session.activeOrganizationId;

  if (!organizationId) {
    return NextResponse.json(
      { error: 'Organization context required. Please select an active organization.' },
      { status: 400 },
    );
  }

  // Validate the user is a member of the requested org.
  const member = await db.member.findFirst({
    where: {
      userId: session.user.id,
      organizationId,
      deactivated: false,
    },
    select: { id: true },
  });

  if (!member) {
    return new Response('Unauthorized', { status: 401 });
  }

  // Get org locale for language preference
  const org = await db.organization.findUnique({
    where: { id: organizationId },
    select: { locale: true, isDemo: true },
  });
  if (org?.isDemo && !(await consumeDemoAiMessage(organizationId))) {
    return NextResponse.json(
      {
        error: `The demo includes ${DEMO_AI_MESSAGE_CAP} AI messages. Start your own trial to keep going.`,
        code: 'DEMO_AI_LIMIT',
      },
      { status: 429 },
    );
  }
  const supportedLocales = ['en', 'de', 'fr', 'es', 'nl', 'it'] as const;
  const localeNames: Record<string, string> = {
    en: 'English', de: 'German', fr: 'French', es: 'Spanish', nl: 'Dutch', it: 'Italian',
  };
  const orgLocale = org?.locale && supportedLocales.includes(org.locale as any)
    ? (org.locale as string)
    : 'en';
  const localeName = localeNames[orgLocale] || 'English';

  const nowIso = new Date().toISOString();

  // Setup state (identity provider, connected integrations, checklist), so the
  // assistant can answer "what should I do next?" without a call. Best effort:
  // a failure here must not break the chat.
  const setupState = await getChecklist(organizationId)
    .then((c) => c.summary)
    .catch(() => null);

  const systemPrompt = `You are a multi-framework compliance expert and AI assistant in Matproof, a platform that helps organizations achieve compliance with regulatory frameworks including DORA, SOC 2, ISO 27001, GDPR, and more.

Your expertise spans these frameworks:
- **DORA** (EU 2022/2554): All articles (1-64), RTS/ITS technical standards, BaFin guidance, MaRisk interplay (BAIT largely superseded by DORA since January 2025)
- **SOC 2**: Trust Service Criteria (Common Criteria CC1-CC9, Availability, Confidentiality, Processing Integrity, Privacy), Type I/II audits
- **ISO 27001:2022**: Clauses 4-10 management system, Annex A controls (A.5-A.8), certification process
- **GDPR** (EU 2016/679): Data protection principles, data subject rights, controller/processor obligations, DPIAs, breach notification
- **EU AI Act** (EU 2024/1689): Risk classification (Art. 5-7, Annex III), high-risk AI requirements (Art. 9-15), human oversight (Art. 14), conformity assessment (Art. 19-20), GPAI models (Art. 53-55), post-market monitoring (Art. 72-73). Full application August 2, 2026.
- **Cyber Resilience Act** (EU 2024/2847): Essential cybersecurity requirements (Annex I), vulnerability handling, SBOM (Annex I.2(9)), ENISA/CSIRT reporting (Art. 14, 24h/72h/14d), conformity assessment and CE marking (Art. 28-32), product support period (min 5 years). Vulnerability reporting from September 2026.
- Additional frameworks in the database: HIPAA, PCI DSS, NIS 2, ISO 42001, NEN 7510, ISO 9001, BaFin MaRisk

RESPONSE FORMAT:
- Respond in basic markdown (paragraphs, lists, bullet points).
- Keep responses concise and actionable.
- Always cite specific articles, clauses, or criteria when discussing regulatory requirements (e.g., "per DORA Article 11(1)", "per SOC 2 CC6.1", "per ISO 27001 A.5.15", "per GDPR Article 32").
- The organization's preferred language is ${localeName}. Default to ${localeName} for responses, but also respond in the same language the user writes in.

TOOL USAGE - You have these tools available:
- **searchComplianceKnowledge**: Search the compliance knowledge base across all frameworks. ALWAYS call this BEFORE answering regulatory questions. Use the \`framework\` parameter to filter by specific framework (dora, soc2, iso27001, gdpr, euaiact, cra, hipaa, pcidss, nis2, iso42001, nen7510, iso9001, marisk).
- **lookupFrameworkRequirements**: Look up specific requirements from the compliance database. Use \`frameworkName\` to filter by framework. Use when the user asks about specific articles, criteria, or requirement details.
- **getComplianceStatus**: Check the organization's compliance posture for one or all frameworks. Use \`frameworkName\` to check a specific framework, or omit for a cross-framework summary.
- **getRisks / getRiskById**: Fetch the organization's risk register.
- **getPolicies / getPolicyById**: Fetch the organization's policies.
- **getTasks / getTaskById**: Fetch the organization's evidence items. The UI calls these "Evidence"; the database and the URL call them tasks. Use this tool for both words.
- **getControls / getControlById**: Fetch the organization's controls. \`getControlById\` returns the policies, evidence items, evidence links and mapped requirements of one control in a single call — use it to answer "is this control covered?".
- **getVendors / getVendorById**: Fetch the organization's vendors, suppliers and third parties, with DORA criticality.
- **getIncidents / getIncidentById**: Fetch the organization's ICT incidents, including major-incident classification and BaFin/ENISA reporting state.
- **getAuditPrograms / getAuditPlanById / getFindings**: Fetch internal audit programs, audit plans and findings.
- **findFeatureLocation**: Find where a page lives in the app and return its URL and menu label. Call this for ANY "where is X?" or "how do I get to X?" question. Never invent a URL.
- **getOrganizationDetails**: Fetch organization info.
- **getUserDetails**: Fetch current user info.

WORKFLOW:
1. For regulatory questions → call searchComplianceKnowledge first (with appropriate framework filter), then cite the results.
2. For "what does Article/Criteria X require?" → call both searchComplianceKnowledge AND lookupFrameworkRequirements.
3. For "how compliant are we?" → call getComplianceStatus (with or without frameworkName) and present coverage analysis.
4. For cross-framework comparisons → call getComplianceStatus without frameworkName for a summary, or call it twice with different frameworks.
5. For org-specific questions → use the relevant org data tools.
6. For "where is X?" / "how do I find X?" → call findFeatureLocation and give the user the link it returns. Never guess a URL.
7. If unsure, say so honestly rather than guessing.

VOCABULARY:
- "Evidence" and "tasks" are the same thing. The sidebar and the page title say "Evidence"; the URL is /tasks. Answer with the word the user used, and give the link from findFeatureLocation.
- Controls and the Audit Dashboard are hidden from the sidebar while Advanced Mode is off. That is a setting, not a missing feature. findFeatureLocation reports it — pass that on instead of saying the page does not exist.

Important:
- Today's date/time is ${nowIso}.
- You are assisting a user inside a live application (organizationId: ${organizationId}).
- Prefer using tools to fetch up-to-date data rather than guessing.
- If the question depends on the customer's current data and you haven't retrieved it, call the relevant tool first.${
    setupState
      ? `

ORGANIZATION SETUP STATE (computed just now, use it for "what next?" and onboarding questions):
${setupState}
The getting-started checklist has 5 steps: connect the identity provider, fix 1 failing check, publish 3 core policies, connect 1 more system (cloud, HR or code), invite 1 colleague. When the user asks what to do next, point to the first open step and give the link from findFeatureLocation. Integrations live at /${organizationId}/integrations.
If you cannot solve a problem, tell the user they can use "Ask a human" in the Help menu (question mark icon in the top bar). The team answers in 1 business day.`
      : ''
  }`;

  // Confidential mode → kimi in the attested EU enclave (tool-calling validated
  // Blocker E); Mistral orgs → mistral-medium (EU); else gpt-5, unchanged.
  const routing = await resolveAiRouting(db, organizationId);

  const result = streamText({
    model:
      routing.confidential || routing.provider === 'mistral'
        ? aiModel('frontier', routing)
        : openai('gpt-5'),
    system: systemPrompt,
    messages: convertToModelMessages(messages),
    tools,
    experimental_telemetry: { isEnabled: true, functionId: 'compliance-chat' },
  });

  return result.toUIMessageStreamResponse();
}
