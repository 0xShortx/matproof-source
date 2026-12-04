'use server';

import { authActionClient } from '@/actions/safe-action';
import { retrieveComplianceContext } from '@/lib/vector/core/retrieve-compliance-context';
import { model as aiModel, CITATION_GUIDE } from '@matproof/ai';
import { resolveAiRouting } from '@matproof/db';
import { db } from '@db/server';
import { openai } from '@ai-sdk/openai';
import { generateText } from 'ai';
import { z } from 'zod';

// What each report stage must cover (DORA Art. 19 + RTS 2025/301 Art. 5).
const STAGE_GUIDANCE: Record<string, { title: string; instruction: string }> = {
  initial: {
    title: 'Initial notification',
    instruction:
      'INITIAL NOTIFICATION (due within 4 hours of classifying the incident as major, and no later than 24 hours from detection). Cover: the basis for classifying the incident as major, incident type, the ICT services/functions affected, geographic spread, whether critical/important functions are impacted, the initial impact assessment, current containment status, and an estimated recovery timeline. Be factual and concise — this is an early alert.',
  },
  intermediate: {
    title: 'Intermediate report',
    instruction:
      'INTERMEDIATE REPORT (due within 72 hours of the initial notification). Cover: an updated impact assessment, progress of the root-cause analysis, affected entities/clients and whether they were notified, the remediation/containment measures taken so far, and any cross-border implications. Note any material change since the initial notification.',
  },
  final: {
    title: 'Final report',
    instruction:
      'FINAL REPORT (due within one month of incident resolution). Cover: the complete root-cause analysis, the total/quantified impact, the full set of remediation measures implemented, lessons learned, and preventive measures to avoid recurrence.',
  },
};

export const generateIncidentReportAction = authActionClient
  .inputSchema(
    z.object({
      incidentId: z.string().min(1),
      stage: z.enum(['initial', 'intermediate', 'final']),
    }),
  )
  .metadata({
    name: 'generate-incident-report',
    track: { event: 'generate-incident-report', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { incidentId, stage } = parsedInput;
    const { session } = ctx;
    const orgId = session?.activeOrganizationId;
    if (!orgId) throw new Error('No active organization');

    const incident = await db.iCTIncident.findUnique({
      where: { id: incidentId, organizationId: orgId },
    });
    if (!incident) throw new Error('Incident not found');

    // Confidential orgs → fast in-enclave model (gemma); else OpenAI. Reports
    // are factual/structured, so the balanced model + grounding is the right
    // tier (and avoids kimi latency in a server action).
    const routing = await resolveAiRouting(db, orgId);
    const model =
      routing.confidential || routing.provider === 'mistral'
        ? aiModel('balanced', routing)
        : openai('gpt-4o-mini');

    const grounding = await retrieveComplianceContext(
      'DORA major ICT incident reporting timeline content competent authority RTS 2025/301',
      orgId,
      { framework: 'dora' },
    );

    const stageInfo = STAGE_GUIDANCE[stage];
    const fmt = (d: Date | null | undefined) => (d ? new Date(d).toISOString() : '—');

    const incidentFacts = `INCIDENT RECORD (source of truth — use only these facts; do not invent):
- Title: ${incident.title}
- Description: ${incident.description}
- Severity: ${incident.severity} · Status: ${incident.status}
- Classified as major: ${incident.isMajor ? 'yes' : 'no'}${incident.majorClassificationReasons?.length ? ` (reasons: ${incident.majorClassificationReasons.join('; ')})` : ''}
- Affected services: ${incident.affectedServices ?? '—'}
- Critical/important functions affected: ${incident.criticalServicesAffected ? 'yes' : 'no'}
- Geographic spread: ${incident.geographicSpread ?? '—'}
- Data loss occurred: ${incident.dataLossOccurred ? 'yes' : 'no'}${incident.dataLossTypes?.length ? ` (${incident.dataLossTypes.join(', ')})` : ''}
- Reputational impact: ${incident.reputationalImpactLevel ?? '—'}
- Detected at: ${fmt(incident.detectedAt)} · Classified at: ${fmt(incident.classifiedAt)}
- Contained at: ${fmt(incident.containedAt)} · Resolved at: ${fmt(incident.resolvedAt)}
- Root cause: ${incident.rootCause ?? '—'}
- Containment actions: ${incident.containmentActions ?? '—'}
- Resolution notes: ${incident.resolutionNotes ?? '—'}
- Lessons learned: ${incident.lessonsLearned ?? '—'}`;

    const { text } = await generateText({
      model,
      system: `You draft DORA major-incident reports submitted to the competent authority, per Regulation (EU) 2022/2554 Article 19 and the RTS Commission Delegated Regulation (EU) 2025/301. Write a clear, structured, submission-ready report using markdown headings. Use ONLY facts from the incident record; where a required field is unknown, write "To be confirmed" rather than inventing. Cite the relevant DORA articles accurately.

${CITATION_GUIDE}${grounding ? `\n\nAUTHORITATIVE REGULATION TEXT:\n${grounding}` : ''}`,
      prompt: `Draft the **${stageInfo.title}** for the following major ICT-related incident.

${stageInfo.instruction}

${incidentFacts}`,
      abortSignal: AbortSignal.timeout(60_000),
    });

    return {
      report: text,
      stage,
      model: routing.confidential
        ? 'confidential (EU enclave)'
        : routing.provider === 'mistral'
          ? 'mistral (EU)'
          : 'standard',
    };
  });
