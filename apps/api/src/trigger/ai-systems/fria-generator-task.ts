import { db } from '@matproof/db';
import { aiModel, frontierStructured } from '@matproof/ai';
import { logger, queue, schemaTask, tags } from '@trigger.dev/sdk';
import { generateObject } from 'ai';
import { z } from 'zod';

import { resolveAiRouting } from '../../ai/confidential-routing';
import { findGlobalComplianceReference } from '../../vector-store/lib/core/find-similar';

const FRIA_GENERATOR_TASK_ID = 'fria-generator' as const;

// --- Payload schema ---
//
// Caller passes only the row IDs; the task pulls AiSystem / Risks /
// Incidents context from the DB so we don't have to keep two copies of
// the source-of-truth in sync.

const friaGeneratorPayload = z.object({
  friaId: z.string(),
  aiSystemId: z.string(),
  organizationId: z.string(),
});

// --- Result schema ---
//
// Maps 1:1 to Fria column shape (Art. 27(1)(a)-(d) + meta). Each top-level
// key here is also written to the matching JSON column on Fria so the
// wizard can read/edit per-section without touching `llmDraft`. The full
// object is also snapshotted into `llmDraft` for diff vs. human edits.

const friaResultSchema = z.object({
  // Art. 27(1)(a) — system description
  systemDescription: z.object({
    processes: z.string().describe('The processes in which the AI system will be used'),
    intendedPurpose: z.string().describe('The intended purpose per Art. 13'),
    frequencyOfUse: z.enum(['continuous', 'daily', 'weekly', 'monthly', 'event_driven']),
    durationOfUse: z.string().describe('Expected duration of deployment'),
    deploymentContext: z.string().describe('Deployment environment and integration context'),
  }),

  // Art. 27(1)(b) — affected natural persons
  affectedPersons: z.object({
    categories: z.array(z.string()).describe('Categories of natural persons affected'),
    estimatedScale: z.string().describe('Estimated number / scale of persons affected'),
    vulnerablePopulations: z.object({
      children: z.boolean(),
      elderly: z.boolean(),
      personsWithDisabilities: z.boolean(),
      socioeconomicallyDisadvantaged: z.boolean(),
      ethnicMinorities: z.boolean(),
      other: z.array(z.string()),
    }),
    geographicScope: z.array(z.string()).describe('Countries / regions where affected persons reside'),
  }),

  // Art. 27(1)(c) — specific risks of harm to fundamental rights, one entry
  // per impacted EU Charter right.
  riskEvaluation: z.array(
    z.object({
      euCharterArticle: z
        .string()
        .describe('EU Charter article, e.g. "Art. 1 — Human Dignity", "Art. 21 — Non-discrimination"'),
      riskDescription: z.string().describe('Specific risk to this right'),
      likelihood: z.enum(['rare', 'unlikely', 'possible', 'likely', 'almost_certain']),
      severity: z.enum(['negligible', 'minor', 'moderate', 'major', 'catastrophic']),
      reversibility: z.enum(['fully_reversible', 'partially_reversible', 'irreversible']),
      scale: z.enum(['individual', 'group', 'community', 'societal']),
      affectedSubgroups: z.array(z.string()).describe('Subgroups disproportionately impacted'),
    }),
  ),

  // Art. 27(1)(d) — human oversight measures
  humanOversightMeasures: z.object({
    overrideMechanism: z.string().describe('How the deployer can override the AI output'),
    overseerCompetence: z.string().describe('Competence / training required of human overseers'),
    overseerAuthority: z.string().describe('Authority and resources granted to overseers'),
    monitoringFrequency: z.string().describe('How often human review occurs'),
    deactivationProcedure: z.string().describe('Procedure to deactivate the system if needed'),
    complaintChannel: z.string().describe('Channel for affected persons to raise complaints'),
  }),

  // Art. 27(1)(d) — measures to mitigate identified risks
  riskMitigation: z.object({
    biasTestingThresholds: z.array(z.string()).describe('Quantitative bias testing thresholds'),
    technicalSafeguards: z.array(z.string()),
    organizationalSafeguards: z.array(z.string()),
    redressMechanisms: z.array(z.string()).describe('Mechanisms for redress when harm occurs'),
  }),

  // Meta
  overallRiskLevel: z.enum(['low', 'medium', 'high', 'critical']),
  confidence: z.number().min(0).max(1).describe('Confidence in this draft (0-1)'),
  recommendsLegalReview: z.boolean().describe('Whether legal review is recommended before approval'),
  citations: z.array(
    z.object({
      article: z.string().describe('EU AI Act or EU Charter article cited'),
      relevance: z.string().describe('Why this article applies'),
    }),
  ),
});

// --- System prompt ---
//
// Encodes Art. 27(1) structure and the EU Charter rights most likely to be
// impacted by AI deployments. Full Charter / Act text is NOT inlined — too
// long for redeploys. Instead, verbatim article text is retrieved per-job
// from the global compliance index (see findGlobalComplianceReference
// below) and appended to the user prompt. This static prompt is the
// baseline; the retrieved chunks are the citation source-of-truth.

const FRIA_SYSTEM_PROMPT = `You are an EU AI Act Art. 27 Fundamental Rights Impact Assessment (FRIA) expert. Your task is to draft a comprehensive FRIA for a high-risk AI system, per Regulation (EU) 2024/1689.

## When is a FRIA required?

Art. 27(1) mandates a FRIA before first use, on substantial modification, or on periodic review, when the deployer is:
- A public body, or a private entity providing public services
- A deployer of an Annex III(5)(b) credit-scoring system
- A deployer of an Annex III(5)(c) life or health insurance pricing/risk-assessment system

## Required sections (Art. 27(1))

(a) A description of the deployer's processes in which the high-risk AI system will be used in line with its intended purpose
(b) A description of the period of time and frequency in which each high-risk AI system is intended to be used
(c) The categories of natural persons and groups likely to be affected by its use in the specific context
(d) The specific risks of harm likely to have an impact on the categories of persons identified, taking into account the information given by the provider per Art. 13
(e) A description of the implementation of human oversight measures, per the instructions for use
(f) The measures to be taken in the case of the materialisation of those risks, including arrangements for internal governance and complaint mechanisms

## EU Charter of Fundamental Rights — rights most often impacted by AI

Title I — Dignity:
- Art. 1 — Human Dignity
- Art. 3 — Right to integrity of the person
- Art. 4 — Prohibition of torture and inhuman/degrading treatment
- Art. 5 — Prohibition of slavery and forced labour

Title II — Freedoms:
- Art. 7 — Respect for private and family life
- Art. 8 — Protection of personal data
- Art. 10 — Freedom of thought, conscience and religion
- Art. 11 — Freedom of expression and information
- Art. 14 — Right to education
- Art. 15 — Freedom to choose an occupation and right to engage in work

Title III — Equality:
- Art. 20 — Equality before the law
- Art. 21 — Non-discrimination
- Art. 23 — Equality between women and men
- Art. 24 — Rights of the child
- Art. 25 — Rights of the elderly
- Art. 26 — Integration of persons with disabilities

Title IV — Solidarity:
- Art. 27 — Workers' right to information and consultation
- Art. 28 — Right of collective bargaining and action
- Art. 30 — Protection in the event of unjustified dismissal
- Art. 31 — Fair and just working conditions
- Art. 33 — Family and professional life
- Art. 34 — Social security and social assistance
- Art. 35 — Health care

Title V — Citizens' Rights:
- Art. 41 — Right to good administration

Title VI — Justice:
- Art. 47 — Right to an effective remedy and to a fair trial
- Art. 48 — Presumption of innocence and right of defence

## Risk evaluation guidance

For Art. 27(1)(c)-(d), enumerate ONE entry per impacted Charter right. Be specific: "credit scoring may discriminate against ethnic minorities (Art. 21)" not "the system may be biased". Take into account vulnerable populations (children, elderly, persons with disabilities, socioeconomically disadvantaged groups, ethnic minorities) and explicitly flag disproportionate impact.

Likelihood / severity / reversibility / scale should reflect the worst plausible case in the specific deployment context, not the average case. A FRIA exists to surface risks for human review — be conservative.

## Human oversight (Art. 27(1)(e) + Art. 14)

Oversight must be effective, not nominal. The overseer must have the competence, authority, and resources to act on the system's output, and a clear procedure to deactivate the system if needed. Complaint channels must be reachable by the affected persons themselves, not only by the deployer's staff.

## Output

Produce a balanced draft assessment. Always recommend legal review before approval (\`recommendsLegalReview: true\`) — a FRIA is a legal instrument and a deployer must take regulatory responsibility. Cite EU AI Act articles and EU Charter articles you relied on; cite the Annex III category when relevant. Be conservative on \`confidence\`: 0.6-0.75 is appropriate for a first-pass AI scaffold awaiting legal review.`;

// --- Task ---

export const friaGeneratorTask = schemaTask({
  id: FRIA_GENERATOR_TASK_ID,
  queue: queue({ name: 'fria-generation', concurrencyLimit: 3 }),
  schema: friaGeneratorPayload,
  retry: {
    maxAttempts: 2,
    factor: 2,
    minTimeoutInMs: 2000,
    maxTimeoutInMs: 15000,
  },
  maxDuration: 1000 * 60 * 15, // 15 minutes — FRIA prompts can be long
  run: async (payload) => {
    const { friaId, aiSystemId, organizationId } = payload;
    await tags.add([`org:${organizationId}`, `fria:${friaId}`]);

    logger.info('Starting FRIA draft generation', { friaId, aiSystemId });

    // Verify the FRIA exists and belongs to the organization.
    const fria = await db.fria.findFirst({
      where: { id: friaId, organizationId },
      select: { id: true, status: true },
    });

    if (!fria) {
      throw new Error(
        `FRIA ${friaId} not found in organization ${organizationId}`,
      );
    }

    // Pull AI system context (the source of truth — don't trust the caller).
    const aiSystem = await db.aiSystem.findFirst({
      where: { id: aiSystemId, organizationId },
      select: {
        id: true,
        name: true,
        description: true,
        purpose: true,
        provider: true,
        providerType: true,
        version: true,
        riskCategory: true,
        annexIiiCategory: true,
        humanOversightType: true,
        isGpaiModel: true,
        gpaiHasSystemicRisk: true,
        classificationSuggestion: true,
        risks: {
          select: { title: true, description: true, impact: true, likelihood: true },
          take: 20,
        },
        incidents: {
          select: { title: true, description: true, severity: true },
          take: 10,
        },
      },
    });

    if (!aiSystem) {
      throw new Error(
        `AI System ${aiSystemId} not found in organization ${organizationId}`,
      );
    }

    if (
      aiSystem.riskCategory !== 'high_risk' &&
      aiSystem.riskCategory !== 'prohibited'
    ) {
      logger.warn(
        'FRIA requested for non-high-risk system — Art. 27 only mandates FRIAs for high-risk deployments. Drafting anyway since the request was explicit.',
        { aiSystemId, riskCategory: aiSystem.riskCategory },
      );
    }

    // Pull org context for the affected-persons / scale assessment.
    // Industry / team size live in Onboarding.companyDetails (a JSON
    // bag populated during signup), not on Organization directly.
    const [organization, onboarding] = await Promise.all([
      db.organization.findFirst({
        where: { id: organizationId },
        select: { name: true },
      }),
      db.onboarding.findUnique({
        where: { organizationId },
        select: { companyDetails: true },
      }),
    ]);
    const companyDetails = onboarding?.companyDetails as
      | Record<string, any>
      | null;

    const userPrompt = [
      `Draft a FRIA scaffold for the following high-risk AI system deployment.`,
      ``,
      `## Deployer`,
      `Organization: ${organization?.name ?? 'unknown'}`,
      companyDetails?.industry ? `Industry: ${companyDetails.industry}` : null,
      companyDetails?.teamSize ? `Team size: ${companyDetails.teamSize}` : null,
      companyDetails?.dataLocation
        ? `Primary data location: ${companyDetails.dataLocation}`
        : null,
      ``,
      `## AI System`,
      `Name: ${aiSystem.name}`,
      aiSystem.description ? `Description: ${aiSystem.description}` : null,
      aiSystem.purpose ? `Intended purpose: ${aiSystem.purpose}` : null,
      aiSystem.provider ? `Provider: ${aiSystem.provider}` : null,
      aiSystem.providerType ? `Provider type: ${aiSystem.providerType}` : null,
      aiSystem.version ? `Version: ${aiSystem.version}` : null,
      `Risk classification: ${aiSystem.riskCategory}`,
      aiSystem.annexIiiCategory
        ? `Annex III category: ${aiSystem.annexIiiCategory}`
        : null,
      aiSystem.humanOversightType
        ? `Human oversight type: ${aiSystem.humanOversightType}`
        : null,
      aiSystem.isGpaiModel
        ? `GPAI model: yes${aiSystem.gpaiHasSystemicRisk ? ' (with systemic risk)' : ''}`
        : null,
      ``,
      aiSystem.risks.length
        ? `## Previously identified risks (${aiSystem.risks.length})\n${aiSystem.risks
            .map(
              (r) =>
                `- ${r.title}${r.description ? `: ${r.description}` : ''} [impact=${r.impact ?? '?'}, likelihood=${r.likelihood ?? '?'}]`,
            )
            .join('\n')}`
        : null,
      aiSystem.incidents.length
        ? `## Past ICT incidents (${aiSystem.incidents.length})\n${aiSystem.incidents
            .map(
              (i) =>
                `- ${i.title}${i.description ? `: ${i.description}` : ''} [severity=${i.severity ?? '?'}]`,
            )
            .join('\n')}`
        : null,
      ``,
      `Generate the full Art. 27(1) FRIA: system description, affected persons (with vulnerable-population flags), risk evaluation per impacted EU Charter right, human oversight measures, and risk mitigation. Cite the EU AI Act and EU Charter articles you relied on.`,
    ]
      .filter(Boolean)
      .join('\n');

    // §1.6 — retrieve relevant EU AI Act + EU Charter statute text from the
    // global compliance-reference index so the model cites real article
    // wording instead of relying on its memorized (and sometimes stale)
    // version. Graceful degrade: empty array on Upstash failure, in which
    // case the system prompt's enumerated rights remain the fallback.
    const retrievalQuestion = [
      'Fundamental Rights Impact Assessment requirements under EU AI Act Art. 27.',
      aiSystem.annexIiiCategory
        ? `For high-risk AI system in Annex III category: ${aiSystem.annexIiiCategory}.`
        : null,
      'Risk management (Art. 9), human oversight (Art. 14), transparency (Art. 13).',
      'EU Charter of Fundamental Rights — human dignity, non-discrimination, privacy, data protection, equality, child rights.',
      aiSystem.isGpaiModel
        ? `GPAI obligations under Art. 53${aiSystem.gpaiHasSystemicRisk ? ' and Art. 55 systemic risk' : ''}.`
        : null,
    ]
      .filter(Boolean)
      .join(' ');

    const statuteChunks = await findGlobalComplianceReference(
      retrievalQuestion,
      payload.organizationId,
      { framework: 'ai-act', topK: 10 },
    );

    const statuteSection =
      statuteChunks.length > 0
        ? [
            '',
            '## Relevant statute text (retrieved from knowledge base)',
            '',
            'Use this verbatim text to ground your citations. When you cite an article, base your interpretation on the quoted text below rather than memorized wording.',
            '',
            ...statuteChunks.map(
              (c) =>
                `### ${c.documentName ?? c.sourceId} (score ${c.score.toFixed(2)})\n\n${c.content}`,
            ),
          ].join('\n')
        : '';

    const fullPrompt = userPrompt + statuteSection;

    logger.info('Retrieved statute chunks for FRIA', {
      friaId,
      chunkCount: statuteChunks.length,
      topScore: statuteChunks[0]?.score,
      promptCharsBefore: userPrompt.length,
      promptCharsAfter: fullPrompt.length,
    });

    // gpt-4o (not -mini) for structured-output reliability. Caught
    // 2026-05-24 on prod: gpt-4o-mini intermittently fails the
    // friaResultSchema validation with `AI_NoObjectGeneratedError:
    // response did not match schema` — the schema is complex
    // (5 nested objects + an array of 8-field objects with 4 enums
    // each + ~20 string fields) and gpt-4o-mini's structured-output
    // mode doesn't always produce a strictly-conformant payload.
    // gpt-4o handles it. Cost delta is ~$0.01/draft vs $0.001 — fine.
    const routing = await resolveAiRouting(payload.organizationId);

    const { object: fr } = await generateObject({
      model: frontierStructured(routing), // confidential → enclave kimi (reasoning off); standard → Anthropic
      schema: friaResultSchema,
      system: FRIA_SYSTEM_PROMPT,
      prompt: fullPrompt,
      experimental_telemetry: {
        isEnabled: true,
        functionId: FRIA_GENERATOR_TASK_ID,
      },
    });

    logger.info('FRIA draft generated', {
      friaId,
      overallRiskLevel: fr.overallRiskLevel,
      confidence: fr.confidence,
      riskEvaluationCount: fr.riskEvaluation.length,
      recommendsLegalReview: fr.recommendsLegalReview,
    });

    // Persist: populate the editable per-section columns AND the full
    // snapshot in llmDraft (so the wizard can diff human edits vs. the
    // original AI draft). Re-running the task overwrites both.
    // triggerRunId is cleared so the UI exits the "Generating..." badge
    // — the matching cleanup on failure lives in onFailure below.
    const now = new Date();
    await db.fria.update({
      where: { id: friaId },
      data: {
        systemDescription: fr.systemDescription as any,
        affectedPersons: fr.affectedPersons as any,
        riskEvaluation: fr.riskEvaluation as any,
        humanOversightMeasures: fr.humanOversightMeasures as any,
        riskMitigation: fr.riskMitigation as any,
        llmDraft: fr as any,
        llmDraftedAt: now,
        llmConfidence: fr.confidence,
        triggerRunId: null,
      },
    });

    logger.info('FRIA draft saved', { friaId });

    return {
      success: true,
      friaId,
      overallRiskLevel: fr.overallRiskLevel,
      confidence: fr.confidence,
      riskEvaluationCount: fr.riskEvaluation.length,
      recommendsLegalReview: fr.recommendsLegalReview,
    };
  },
  // Fires once after all retries are exhausted. Clear triggerRunId so
  // the UI's polling on /run-status sees isCompleted + isSuccess=false
  // and surfaces the error instead of spinning forever. The global
  // sentryOnFailure hook in trigger.config still fires for Sentry —
  // task-level onFailure composes additively, doesn't replace it.
  onFailure: async ({ payload, error }) => {
    try {
      await db.fria.update({
        where: { id: payload.friaId },
        data: { triggerRunId: null },
      });
      logger.info('Cleared triggerRunId after terminal failure', {
        friaId: payload.friaId,
        error: error instanceof Error ? error.message : String(error),
      });
    } catch (err) {
      // Don't mask the original failure — log and move on.
      logger.error('Failed to clear triggerRunId in onFailure', {
        friaId: payload.friaId,
        cleanupError: err instanceof Error ? err.message : String(err),
      });
    }
  },
});
