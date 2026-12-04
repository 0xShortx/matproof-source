import { db } from '@matproof/db';
import { aiModel } from '@matproof/ai';
import { resolveAiRouting } from '../../ai/confidential-routing';
import { logger, queue, schemaTask, tags } from '@trigger.dev/sdk';
import { generateObject } from 'ai';
import { z } from 'zod';

import { findGlobalComplianceReference } from '../../vector-store/lib/core/find-similar';

const RESILIENCE_PROGRAMME_GENERATOR_TASK_ID =
  'resilience-programme-generator' as const;

// Caller passes only the row id + org; the task pulls the programme, its
// in-period pentest runs (incl. TLPT metadata) and DORA reference text from
// the DB so we never duplicate the source of truth.
const payloadSchema = z.object({
  programmeId: z.string(),
  organizationId: z.string(),
});

// Maps 1:1 to the ResilienceTestingProgramme section columns (Art. 24–27 +
// executive summary + meta). Each top-level key is written to the matching
// column; the whole object is snapshotted into llmDraft for human-edit diff.
const resultSchema = z.object({
  // Art. 24 — the testing programme itself
  programmeGovernance: z.object({
    objective: z.string().describe('Purpose + scope of the resilience testing programme'),
    governance: z.string().describe('Ownership, approval, and oversight of the programme'),
    riskBasedApproach: z.string().describe('How tests are prioritised by risk (Art. 24(2))'),
    testTypes: z.array(z.string()).describe('Range of assessments/tests in the programme'),
    frequency: z.string().describe('Overall testing cadence across the programme'),
    remediationProcess: z.string().describe('How findings are prioritised + remediated (Art. 24(5))'),
  }),
  // Art. 25 — testing of ICT tools and systems
  testInventory: z.object({
    summary: z.string().describe('Narrative summary of the tests performed in the period'),
    coverage: z.array(z.string()).describe('ICT systems / surfaces covered by testing'),
    methodologies: z.array(z.string()).describe('Test methodologies used (e.g. vuln assessment, scenario-based, pentest)'),
    notableFindings: z.string().describe('Material findings + their resolution status'),
  }),
  // Art. 26 — advanced testing via TLPT
  tlptSummary: z.object({
    performed: z.boolean().describe('Whether a TLPT exercise was performed in scope'),
    scenario: z.string().describe('Threat scenario exercised (empty if none)'),
    tier: z.string().describe('TIBER-EU tier / scope (empty if none)'),
    threatActorEmulated: z.string().describe('Threat actor emulated (empty if none)'),
    tiberEuAlignment: z.string().describe('How the exercise aligns with TIBER-EU phases'),
    periodicityAssessment: z.string().describe('Whether the ~3-year TLPT cadence is met + when the next is due'),
  }),
  // Art. 27 — requirements for testers
  testerIndependence: z.object({
    independenceStatement: z.string().describe('How tester independence is ensured'),
    competence: z.string().describe('Tester competence / certification'),
    internalVsExternal: z.string().describe('Use of internal vs external testers + justification'),
  }),
  executiveSummary: z.object({
    overview: z.string().describe('One-paragraph executive overview for the lead overseer'),
    compliancePosture: z.enum(['compliant', 'partially_compliant', 'gaps_identified']),
    keyGaps: z.array(z.string()).describe('Outstanding gaps against Art. 24–27'),
  }),
  // Meta
  confidence: z.number().min(0).max(1).describe('Confidence in this draft (0-1)'),
  recommendsLegalReview: z.boolean().describe('Whether compliance review is recommended before approval'),
  citations: z.array(
    z.object({
      article: z.string().describe('DORA article cited (e.g. "Art. 26(1)")'),
      relevance: z.string().describe('Why this article applies'),
    }),
  ),
});

const SYSTEM_PROMPT = `You are a DORA (Regulation (EU) 2022/2554) digital operational resilience testing expert. Draft a Digital Operational Resilience Testing Programme document covering Chapter IV, Articles 24–27, for a financial entity, grounded ONLY in the testing evidence provided.

## Articles

- Art. 24 — Establish, maintain and review a sound and comprehensive digital operational resilience testing programme as an integral part of the ICT risk-management framework. Tests must be risk-based and proportionate; findings must be prioritised and remediated.
- Art. 25 — Testing of ICT tools and systems: vulnerability assessments/scans, open-source analyses, network security assessments, gap analyses, physical security reviews, questionnaires, scenario-based tests, compatibility/penetration testing, source-code reviews, etc. At least yearly for ICT systems supporting critical or important functions.
- Art. 26 — Advanced testing via Threat-Led Penetration Testing (TLPT). Significant entities must carry out TLPT at least every 3 years, on live production systems, aligned with the TIBER-EU framework. Testers must meet Art. 27 requirements.
- Art. 27 — Requirements for testers: suitability, technical/organisational capacity, independence, and (for external testers) professional ethics + certification.

## Critical instruction — DO NOT FABRICATE

You are given the actual penetration tests performed in the period. Base the test inventory (Art. 25) and TLPT summary (Art. 26) STRICTLY on that evidence. If no TLPT-flagged test exists in scope, set tlptSummary.performed=false and state plainly in periodicityAssessment that the ~3-year TLPT obligation is NOT yet evidenced and is due. Never invent test results, scenarios, or threat actors. If a section lacks evidence, say so and flag it as a gap. Always set recommendsLegalReview=true — a resilience testing programme is a regulatory artifact requiring sign-off. Be conservative on confidence (0.55–0.75 for an AI scaffold awaiting review).`;

export const resilienceProgrammeGeneratorTask = schemaTask({
  id: RESILIENCE_PROGRAMME_GENERATOR_TASK_ID,
  queue: queue({ name: 'resilience-programme-generation', concurrencyLimit: 3 }),
  schema: payloadSchema,
  retry: { maxAttempts: 2, factor: 2, minTimeoutInMs: 2000, maxTimeoutInMs: 15000 },
  maxDuration: 1000 * 60 * 15,
  run: async (payload) => {
    const { programmeId, organizationId } = payload;
    await tags.add([`org:${organizationId}`, `resilience-programme:${programmeId}`]);

    const programme = await db.resilienceTestingProgramme.findFirst({
      where: { id: programmeId, organizationId },
      select: { id: true, status: true, periodStart: true, periodEnd: true },
    });
    if (!programme) {
      throw new Error(
        `Resilience programme ${programmeId} not found in organization ${organizationId}`,
      );
    }

    // Source of truth: the in-period pentest runs + their TLPT metadata.
    const runRows = await db.securityPenetrationTestRun.findMany({
      where: {
        organizationId,
        createdAt: { gte: programme.periodStart, lte: programme.periodEnd },
      },
      orderBy: { createdAt: 'asc' },
      select: {
        providerRunId: true,
        createdAt: true,
        isTlpt: true,
        tlptTier: true,
        tlptScenario: true,
        threatActorRef: true,
        controlEvidence: {
          where: { requirement: { identifier: { startsWith: 'DORA-Art.' } } },
          select: {
            agentName: true,
            passed: true,
            criticalCount: true,
            highCount: true,
            requirement: { select: { identifier: true, name: true } },
          },
        },
      },
    });

    const organization = await db.organization.findFirst({
      where: { id: organizationId },
      select: { name: true },
    });

    const tlptRuns = runRows.filter((r) => r.isTlpt);

    const testLines = runRows.length
      ? runRows
          .map((r) => {
            const date = r.createdAt.toISOString().split('T')[0];
            const dora = r.controlEvidence
              .map(
                (e) =>
                  `${e.requirement.identifier}(${e.agentName}: ${e.passed ? 'pass' : `${e.criticalCount}C/${e.highCount}H`})`,
              )
              .join(', ');
            return `- ${date} run ${r.providerRunId}${r.isTlpt ? ` [TLPT tier=${r.tlptTier ?? '?'} scenario="${r.tlptScenario ?? '?'}" actor=${r.threatActorRef ?? '?'}]` : ''}${dora ? ` → ${dora}` : ''}`;
          })
          .join('\n')
      : '(no penetration tests were recorded in this period)';

    const userPrompt = [
      `Draft a DORA Art. 24–27 Digital Operational Resilience Testing Programme.`,
      ``,
      `## Entity`,
      `Organization: ${organization?.name ?? 'unknown'}`,
      `Programme period: ${programme.periodStart.toISOString().split('T')[0]} → ${programme.periodEnd.toISOString().split('T')[0]}`,
      ``,
      `## Penetration tests performed in scope (${runRows.length}; ${tlptRuns.length} TLPT-flagged)`,
      testLines,
      ``,
      tlptRuns.length === 0
        ? `NOTE: No TLPT-flagged test in scope — the Art. 26 advanced-testing obligation is NOT evidenced this period. Reflect this honestly.`
        : `NOTE: ${tlptRuns.length} TLPT exercise(s) in scope — summarise the latest for Art. 26.`,
      ``,
      `Produce the full programme: governance (Art. 24), test inventory (Art. 25), TLPT summary (Art. 26), tester independence (Art. 27), and an executive summary. Cite the DORA articles you relied on. Do not invent tests or results beyond the evidence above.`,
    ].join('\n');

    const statuteChunks = await findGlobalComplianceReference(
      'DORA digital operational resilience testing programme Art. 24 25 26 27 TLPT threat-led penetration testing TIBER-EU tester independence.',
      payload.organizationId,
      { framework: 'dora', topK: 10 },
    );
    const statuteSection =
      statuteChunks.length > 0
        ? [
            '',
            '## Relevant DORA statute text (retrieved)',
            '',
            'Ground your citations in this verbatim text.',
            '',
            ...statuteChunks.map(
              (c) => `### ${c.documentName ?? c.sourceId} (score ${c.score.toFixed(2)})\n\n${c.content}`,
            ),
          ].join('\n')
        : '';

    const routing = await resolveAiRouting(payload.organizationId);

    const { object: r } = await generateObject({
      model: aiModel('balanced', routing),
      schema: resultSchema,
      system: SYSTEM_PROMPT,
      prompt: userPrompt + statuteSection,
      experimental_telemetry: {
        isEnabled: true,
        functionId: RESILIENCE_PROGRAMME_GENERATOR_TASK_ID,
      },
    });

    logger.info('Resilience programme draft generated', {
      programmeId,
      tlptPerformed: r.tlptSummary.performed,
      compliancePosture: r.executiveSummary.compliancePosture,
      confidence: r.confidence,
    });

    await db.resilienceTestingProgramme.update({
      where: { id: programmeId },
      data: {
        programmeGovernance: r.programmeGovernance as object,
        testInventory: r.testInventory as object,
        tlptSummary: r.tlptSummary as object,
        testerIndependence: r.testerIndependence as object,
        executiveSummary: r.executiveSummary as object,
        llmDraft: r as object,
        llmDraftedAt: new Date(),
        llmConfidence: r.confidence,
        triggerRunId: null,
      },
    });

    return {
      success: true,
      programmeId,
      tlptPerformed: r.tlptSummary.performed,
      compliancePosture: r.executiveSummary.compliancePosture,
    };
  },
  onFailure: async ({ payload }) => {
    try {
      await db.resilienceTestingProgramme.update({
        where: { id: payload.programmeId },
        data: { triggerRunId: null },
      });
    } catch (err) {
      logger.error('Failed to clear triggerRunId in onFailure', {
        programmeId: payload.programmeId,
        cleanupError: err instanceof Error ? err.message : String(err),
      });
    }
  },
});
