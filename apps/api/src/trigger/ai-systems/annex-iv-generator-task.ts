import { db } from '@matproof/db';
import { aiModel } from '@matproof/ai';
import { resolveAiRouting } from '../../ai/confidential-routing';
import {
  SECTION_ORDER,
  SECTION_BRIEFS,
  sectionEnvelope,
  summarise,
  type SectionKey,
  type SectionOutcome,
} from './annex-iv-sections';
import { logger, queue, schemaTask, tags } from '@trigger.dev/sdk';
import { generateObject } from 'ai';
import { z } from 'zod';

import { findGlobalComplianceReference } from '../../vector-store/lib/core/find-similar';
import { generateAiBom } from '../../annex-iv/ai-bom-generator';

const ANNEX_IV_GENERATOR_TASK_ID = 'annex-iv-generator' as const;

// --- Payload schema ---

const annexIvGeneratorPayload = z.object({
  annexIvId: z.string(),
  aiSystemId: z.string(),
  organizationId: z.string(),
});

// --- Result schema ---
//
// Maps 1:1 to the 9 Annex IV JSON column shapes defined in
// apps/api/src/annex-iv/section-types.ts. The model writes each top-level
// key into the matching AnnexIvDocument column, AND the full object into
// llmDraft so the wizard can diff the human's edits vs the original AI
// scaffold.
//
// Field naming mirrors Regulation (EU) 2024/1689 — Annex IV §1-§9.

const annexIvResultSchema = z.object({
  // §1 — General description of the AI system
  generalDescription: z.object({
    intendedPurpose: z.string().describe('Intended purpose per Art. 13'),
    providerName: z.string().describe("Provider's legal name"),
    providerAddress: z.string().nullable(),
    systemVersion: z.string().describe('Version identifier'),
    softwareInteractions: z
      .string()
      .describe('How the system interacts with other software / hardware'),
    hardwareDependencies: z.string().nullable(),
    userInterfaces: z.string().describe('User interfaces exposed by the system'),
    marketingMaterials: z.array(z.string()),
    formsPlacedOnMarket: z.array(z.string()),
  }),

  // §2 — Detailed description of elements + development process
  detailedDescription: z.object({
    developmentMethods: z.string(),
    systemArchitecture: z.string(),
    computationalResources: z.string().nullable(),
    dataSheets: z.string().nullable(),
    trainingMethodology: z.string(),
    validationMethodology: z.string(),
    testingMethodology: z.string(),
    cybersecurityMeasures: z.string(),
    thirdPartyTools: z.array(
      z.object({
        name: z.string(),
        version: z.string().nullable(),
        purpose: z.string().nullable(),
      }),
    ),
  }),

  // §3 — Monitoring, functioning, control
  monitoringControlling: z.object({
    monitoringCapabilities: z.string(),
    outputAccuracy: z.string(),
    expectedAccuracyLevels: z.string(),
    predictableUnintendedOutcomes: z.string(),
    humanOversightMeasures: z.string(),
    inputDataSpecifications: z.string(),
  }),

  // §4 — Performance metrics + limitations
  performanceLimitations: z.object({
    performanceMetrics: z.array(
      z.object({
        name: z.string(),
        value: z.string(),
        rationale: z.string().nullable(),
      }),
    ),
    knownLimitations: z.array(z.string()),
    foreseeableRiskGroups: z.array(z.string()),
    inputDataLimitations: z.string(),
    geographicLimitations: z.array(z.string()),
    temporalLimitations: z.string().nullable(),
  }),

  // §5 — Risk management system per Art. 9
  riskManagement: z.object({
    riskAssessmentProcess: z.string(),
    identifiedRisks: z.array(
      z.object({
        description: z.string(),
        likelihood: z.enum([
          'rare',
          'unlikely',
          'possible',
          'likely',
          'almost_certain',
        ]),
        severity: z.enum([
          'negligible',
          'minor',
          'moderate',
          'major',
          'catastrophic',
        ]),
        mitigationMeasures: z.array(z.string()),
        residualRisk: z.string().nullable(),
      }),
    ),
    testingProcedures: z.string(),
    riskAcceptanceCriteria: z.string(),
  }),

  // §6 — Changes through lifecycle
  changesMade: z.object({
    changeLog: z.array(
      z.object({
        date: z.string().describe('ISO date'),
        version: z.string(),
        description: z.string(),
        impactAssessment: z.string().nullable(),
        approvedBy: z.string().nullable(),
      }),
    ),
    changeManagementProcedure: z.string(),
  }),

  // §7 — Harmonised standards applied
  standardsApplied: z.object({
    harmonisedStandards: z.array(
      z.object({
        reference: z.string().describe('e.g. "ISO/IEC 23894:2023"'),
        title: z.string().nullable(),
        appliedSections: z.array(z.string()),
      }),
    ),
    commonSpecifications: z.array(z.string()),
    alternativeSolutions: z.string().nullable(),
  }),

  // §8 — Copy of EU declaration of conformity
  //
  // The generator does NOT produce a signed PDF — it only drafts the
  // declaration text. Actual signing + S3 upload is a manual step.
  euDeclaration: z.object({
    declarationGenerated: z.boolean().describe('Always false from the generator'),
    declarationText: z.string().describe('Draft text for the EU declaration of conformity, ready for legal review'),
  }),

  // §9 — Post-market monitoring plan per Art. 72
  postMarketMonitoring: z.object({
    monitoringObjectives: z.string(),
    monitoringSources: z.array(z.string()),
    reviewFrequency: z.enum(['continuous', 'monthly', 'quarterly', 'yearly']),
    responsibleRoles: z.array(z.string()),
    incidentReportingProcedure: z.string(),
    serioustIncidentThreshold: z.string(),
    feedbackLoopToRiskManagement: z.string(),
  }),

  // Meta
  confidence: z
    .number()
    .min(0)
    .max(1)
    .describe('Confidence in this draft (0-1)'),
  recommendsLegalReview: z.boolean(),
  citations: z.array(
    z.object({
      article: z.string().describe('EU AI Act article / Annex section cited'),
      relevance: z.string().describe('Why this article applies'),
    }),
  ),
});

// --- System prompt ---

const ANNEX_IV_SYSTEM_PROMPT = `You are an EU AI Act Annex IV technical-documentation expert. Your task is to draft the 9-section technical documentation required under Article 11 + Annex IV of Regulation (EU) 2024/1689 for a high-risk AI system.

## When is Annex IV technical documentation required?

Article 11 mandates technical documentation for every high-risk AI system before it is placed on the market or put into service. Annex IV enumerates the 9 sections that documentation MUST cover. The documentation is provided to national competent authorities and notified bodies upon request, and is retained for 10 years after placing on the market.

## Required sections (Annex IV §1-§9)

§1 — General description of the AI system, including its intended purpose, the provider's name and address, the version, how the system interacts with other software or hardware, the relevant user interfaces, the marketing materials, and the forms in which the system is placed on the market.

§2 — Detailed description of the elements of the AI system and of the process for its development, including: the methods and steps performed for the development, the system architecture, the computational resources used, the data sheets describing training/validation/testing data, the training/validation/testing methodologies, the cybersecurity measures, and any third-party pre-trained AI systems or tools used.

§3 — Detailed information about monitoring, functioning, and control of the AI system, including its capabilities and limitations in performance, the degrees of accuracy expected, the foreseeable unintended outcomes, the human oversight measures needed, and the specifications on input data.

§4 — Description of the appropriateness of the performance metrics for the specific AI system. Performance metrics MUST be quantified (e.g. accuracy ≥ 0.85 on the test set, F1 ≥ 0.78). List known limitations, foreseeable risk groups, input data limitations, geographic and temporal scope.

§5 — Risk management system per Article 9. Document the iterative risk-management process, identified risks (with likelihood, severity, mitigation, residual risk), testing procedures, and the criteria the provider applied to accept residual risk.

§6 — Description of any change made to the system through its lifecycle. Maintain a change log with date, version, description, impact assessment, approver. Document the change-management procedure.

§7 — List of harmonised standards applied in full or in part. Where harmonised standards are not applied or applied only in part, list the common specifications or alternative solutions adopted to meet the requirements in Chapter III, Section 2.

§8 — Copy of the EU declaration of conformity referred to in Article 47. The generator drafts the declaration TEXT only; signing and S3 upload are manual steps performed by the provider. Always set \`declarationGenerated: false\`.

§9 — Post-market monitoring plan per Article 72, including the objectives, the data sources monitored, the review frequency, the roles responsible, the procedure for incident reporting (Art. 73), the threshold for serious incidents, and how findings feed back into the Article 9 risk management system.

## Drafting guidance

This documentation is read by auditors and notified bodies. Draft each section in clear, audit-ready prose. Be specific to the deployer's context — generic statements like "the system uses machine learning" fail review. Where the AI system context does not include enough information to write a section, draft a placeholder beginning with "To be completed by the provider:" rather than fabricating details.

Cite the relevant Annex IV indent and any Article you relied on (Art. 9, 13, 14, 47, 72 are common). Be conservative on \`confidence\`: 0.55-0.7 is appropriate for a first-pass AI scaffold awaiting provider review. Always set \`recommendsLegalReview: true\` — Annex IV documentation is a regulatory artefact that requires provider sign-off.`;

// --- Task ---

export const annexIvGeneratorTask = schemaTask({
  id: ANNEX_IV_GENERATOR_TASK_ID,
  queue: queue({ name: 'annex-iv-generation', concurrencyLimit: 3 }),
  schema: annexIvGeneratorPayload,
  retry: {
    maxAttempts: 2,
    factor: 2,
    minTimeoutInMs: 2000,
    maxTimeoutInMs: 15000,
  },
  // 9 sections × ~1-2k tokens each — give it room.
  maxDuration: 1000 * 60 * 25, // first pass + a bounded retry of failed sections
  run: async (payload) => {
    const { annexIvId, aiSystemId, organizationId } = payload;
    await tags.add([`org:${organizationId}`, `annexiv:${annexIvId}`]);

    logger.info('Starting Annex IV draft generation', { annexIvId, aiSystemId });

    const annexIv = await db.annexIvDocument.findFirst({
      where: { id: annexIvId, organizationId },
      select: { id: true, status: true },
    });
    if (!annexIv) {
      throw new Error(
        `AnnexIvDocument ${annexIvId} not found in organization ${organizationId}`,
      );
    }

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
          select: {
            title: true,
            description: true,
            impact: true,
            likelihood: true,
          },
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
        'Annex IV documentation requested for non-high-risk system — Article 11 only mandates Annex IV for high-risk deployments. Drafting anyway since the request was explicit.',
        { aiSystemId, riskCategory: aiSystem.riskCategory },
      );
    }

    // Pull org context + onboarding details (industry / team size / data
    // location) so the model can write a section §1 that references the
    // actual provider, not a placeholder.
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

    // Pull the AI BOM so the model can reference real dependencies in §2
    // (third-party tools) and §7 (standards). The BOM is large; truncate
    // when stringified to keep the prompt bounded (~4KB).
    //
    // generateAiBom is a pure function; we assemble its inputs from the DB
    // directly rather than going through the NestJS service (which isn't
    // available in the Trigger.dev runtime).
    let aiBomBlock = '';
    try {
      const fullAiSystem = await db.aiSystem.findFirst({
        where: { id: aiSystemId, organizationId },
      });
      const existingForBom = await db.annexIvDocument.findFirst({
        where: { id: annexIvId },
        select: {
          version: true,
          generalDescription: true,
          detailedDescription: true,
          gitRepoUrl: true,
          gitCommitSha: true,
        },
      });
      const bom = fullAiSystem
        ? generateAiBom({
            aiSystem: {
              id: fullAiSystem.id,
              name: fullAiSystem.name,
              version: fullAiSystem.version,
              description: fullAiSystem.description,
              purpose: fullAiSystem.purpose,
              provider: fullAiSystem.provider,
              providerType: fullAiSystem.providerType,
              riskCategory: fullAiSystem.riskCategory,
              annexIiiCategory: fullAiSystem.annexIiiCategory,
              conformityStatus: fullAiSystem.conformityStatus,
              isGpaiModel: fullAiSystem.isGpaiModel,
              gpaiHasSystemicRisk: fullAiSystem.gpaiHasSystemicRisk,
              gpaiEstimatedFlops: fullAiSystem.gpaiEstimatedFlops,
              gpaiModelCardUrl: fullAiSystem.gpaiModelCardUrl,
              gpaiTrainingDataSummary: fullAiSystem.gpaiTrainingDataSummary,
              gpaiCopyrightPolicy: fullAiSystem.gpaiCopyrightPolicy,
              humanOversightType: fullAiSystem.humanOversightType,
              deployedAt: fullAiSystem.deployedAt,
              lastAssessedAt: fullAiSystem.lastAssessedAt,
              updatedAt: fullAiSystem.updatedAt,
            },
            annexIv: existingForBom
              ? {
                  version: existingForBom.version,
                  generalDescription: existingForBom.generalDescription as any,
                  detailedDescription: existingForBom.detailedDescription as any,
                  gitRepoUrl: existingForBom.gitRepoUrl,
                  gitCommitSha: existingForBom.gitCommitSha,
                }
              : null,
          })
        : null;
      if (!bom) {
        throw new Error('AI system row vanished mid-task');
      }
      const bomString = JSON.stringify(bom, null, 2);
      const truncated =
        bomString.length > 4000
          ? bomString.slice(0, 4000) + '\n… (truncated; full BOM available via GET /v1/ai-systems/:id/ai-bom)'
          : bomString;
      aiBomBlock = [
        '',
        '## AI Bill of Materials (machine-readable, JSON-LD)',
        '',
        '```json',
        truncated,
        '```',
      ].join('\n');
    } catch (err) {
      logger.warn(
        'generateAiBom failed; continuing without BOM context',
        { error: err instanceof Error ? err.message : String(err) },
      );
    }

    // Existing partial-filled section content from the row (for non-destructive
    // generation: the model should fill GAPS, not overwrite user-edited
    // sections). The full row is included in the prompt so the model sees
    // what's already there.
    const existing = await db.annexIvDocument.findFirst({
      where: { id: annexIvId },
      select: {
        generalDescription: true,
        detailedDescription: true,
        monitoringControlling: true,
        performanceLimitations: true,
        riskManagement: true,
        changesMade: true,
        standardsApplied: true,
        euDeclaration: true,
        postMarketMonitoring: true,
        version: true,
      },
    });

    const existingFilled =
      existing &&
      [
        existing.generalDescription,
        existing.detailedDescription,
        existing.monitoringControlling,
        existing.performanceLimitations,
        existing.riskManagement,
        existing.changesMade,
        existing.standardsApplied,
        existing.euDeclaration,
        existing.postMarketMonitoring,
      ].some((s) => s !== null);

    const existingBlock = existingFilled
      ? [
          '',
          `## Existing Annex IV draft (version ${existing!.version})`,
          '',
          'A previous draft of some sections has been recorded. Use it as a starting point — REPLACE empty / placeholder sections, PRESERVE the substance of detailed sections the human has already authored. If a section is already comprehensive, you may polish phrasing but should not strip information.',
          '',
          '```json',
          JSON.stringify(
            {
              generalDescription: existing!.generalDescription,
              detailedDescription: existing!.detailedDescription,
              monitoringControlling: existing!.monitoringControlling,
              performanceLimitations: existing!.performanceLimitations,
              riskManagement: existing!.riskManagement,
              changesMade: existing!.changesMade,
              standardsApplied: existing!.standardsApplied,
              euDeclaration: existing!.euDeclaration,
              postMarketMonitoring: existing!.postMarketMonitoring,
            },
            null,
            2,
          ).slice(0, 4000),
          '```',
        ].join('\n')
      : '';

    const userPrompt = [
      'Draft the full 9-section Annex IV technical documentation for the following high-risk AI system.',
      '',
      '## Provider',
      `Organization: ${organization?.name ?? 'unknown'}`,
      companyDetails?.industry ? `Industry: ${companyDetails.industry}` : null,
      companyDetails?.teamSize
        ? `Team size: ${companyDetails.teamSize}`
        : null,
      companyDetails?.dataLocation
        ? `Primary data location: ${companyDetails.dataLocation}`
        : null,
      '',
      '## AI System',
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
      '',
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
      aiBomBlock || null,
      existingBlock || null,
      '',
      'Produce a complete, audit-ready Annex IV draft covering all 9 sections. Quantify performance metrics where possible. Be explicit about gaps with "To be completed by the provider: …" placeholders rather than fabricating details. For §8, draft the declaration text but leave declarationGenerated: false. Cite the EU AI Act articles you relied on.',
    ]
      .filter(Boolean)
      .join('\n');

    // Retrieve statute text covering Annex IV + Art. 9, 11, 13, 14, 47, 72.
    // topK=15 because Annex IV touches more articles than FRIA does.
    const retrievalQuestion = [
      'Annex IV technical documentation requirements under EU AI Act Article 11.',
      'Risk management Art. 9. Transparency Art. 13. Human oversight Art. 14.',
      'EU declaration of conformity Art. 47.',
      'Post-market monitoring plan Art. 72.',
      aiSystem.annexIiiCategory
        ? `Annex III category: ${aiSystem.annexIiiCategory}.`
        : null,
      aiSystem.isGpaiModel
        ? `GPAI obligations Art. 53${aiSystem.gpaiHasSystemicRisk ? ' + Art. 55 systemic risk' : ''}.`
        : null,
    ]
      .filter(Boolean)
      .join(' ');

    const statuteChunks = await findGlobalComplianceReference(
      retrievalQuestion,
      payload.organizationId,
      { framework: 'ai-act', topK: 15 },
    );

    const statuteSection =
      statuteChunks.length > 0
        ? [
            '',
            '## Relevant statute text (retrieved from knowledge base)',
            '',
            'Use this verbatim text to ground your citations. When you cite an article or Annex indent, base your interpretation on the quoted text below.',
            '',
            ...statuteChunks.map(
              (c) =>
                `### ${c.documentName ?? c.sourceId} (score ${c.score.toFixed(2)})\n\n${c.content}`,
            ),
          ].join('\n')
        : '';

    const fullPrompt = userPrompt + statuteSection;

    logger.info('Retrieved statute chunks for Annex IV', {
      annexIvId,
      chunkCount: statuteChunks.length,
      topScore: statuteChunks[0]?.score,
      promptCharsBefore: userPrompt.length,
      promptCharsAfter: fullPrompt.length,
    });

    // gpt-4o (not -mini) for the same reason as fria-generator: the 9-section
    // schema with nested arrays + enums regularly fails gpt-4o-mini's
    // structured-output validation. gpt-4o handles it. Cost delta ~$0.02/draft.
    // Confidential AI Mode: route this org's data to the attested enclave
    // rather than OpenAI/Anthropic. It is opt-in per call-site, so it has to
    // be resolved here or the module's promise silently does not hold.
    const routing = await resolveAiRouting(payload.organizationId);

    // ── Draft section by section ────────────────────────────────────────────
    //
    // One call per Annex IV section instead of one megaschema call for all
    // nine. Each result is persisted the moment it lands, so a failure in §7
    // leaves §1-§6 on the record rather than discarding the whole run.
    //
    // Concurrency is capped: nine simultaneous structured generations trip
    // provider rate limits, and the enclave has less headroom than OpenAI.
    const CONCURRENCY = 3;
    // §2 (detailed description) is 8 substantial prose fields; 90s aborted it
    // while the lighter sections finished. The heaviest section sets the floor.
    const PER_SECTION_TIMEOUT_MS = 150_000;

    const draftSection = async (key: SectionKey): Promise<SectionOutcome> => {
      try {
        const { object } = await generateObject({
          model: aiModel('fast', routing),
          schema: sectionEnvelope(annexIvResultSchema.shape[key]),
          system: ANNEX_IV_SYSTEM_PROMPT,
          prompt: `${fullPrompt}

---

Draft ONLY this section. Return nothing for the other sections.

${SECTION_BRIEFS[key]}`,
          // A single section cannot legitimately take this long. Bounding each
          // call is what stops one stuck generation from consuming the whole
          // task budget and taking the other eight down with it.
          abortSignal: AbortSignal.timeout(PER_SECTION_TIMEOUT_MS),
          experimental_telemetry: {
            isEnabled: true,
            functionId: `${ANNEX_IV_GENERATOR_TASK_ID}:${key}`,
          },
        });

        // Persist immediately. Partial progress is the whole point.
        await db.annexIvDocument.update({
          where: { id: annexIvId },
          data: { [key]: object.content as any },
        });

        logger.info('Annex IV section drafted', {
          annexIvId,
          section: key,
          confidence: object.confidence,
        });

        return {
          key,
          ok: true,
          content: object.content,
          confidence: object.confidence,
          citations: object.citations,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        // A failed section must not fail the run: the other eight are still
        // worth having, and the caller is told exactly which one is missing.
        logger.error('Annex IV section failed', {
          annexIvId,
          section: key,
          error: message,
        });
        return { key, ok: false, error: message };
      }
    };

    const outcomes: SectionOutcome[] = [];
    for (let i = 0; i < SECTION_ORDER.length; i += CONCURRENCY) {
      const batch = SECTION_ORDER.slice(i, i + CONCURRENCY);
      outcomes.push(...(await Promise.all(batch.map(draftSection))));
    }

    // Retry any section that failed, once, sequentially. Most runs retry zero
    // or one section, so the added cost is a single call — not a second full
    // draft. The retry uses the same per-section budget; a section that fails
    // twice is reported as a genuine gap rather than retried forever.
    const failedFirstPass = outcomes.filter((o) => !o.ok).map((o) => o.key);
    if (failedFirstPass.length > 0) {
      logger.info('Retrying failed Annex IV sections', { sections: failedFirstPass });
      for (const key of failedFirstPass) {
        const retry = await draftSection(key);
        const idx = outcomes.findIndex((o) => o.key === key);
        if (idx >= 0 && retry.ok) outcomes[idx] = retry;
      }
    }

    const summary = summarise(outcomes);

    logger.info('Annex IV draft generated', {
      annexIvId,
      succeeded: summary.succeededKeys.length,
      failed: summary.failedKeys,
      confidence: summary.confidence,
    });

    if (summary.succeededKeys.length === 0) {
      // Nothing landed — surface it as a failure so the UI says so rather than
      // reporting a successful draft of an empty document.
      throw new Error(
        `Annex IV generation produced no sections. Failures: ${outcomes
          .map((o) => `${o.key}: ${o.error}`)
          .join('; ')}`,
      );
    }

    const now = new Date();
    await db.annexIvDocument.update({
      where: { id: annexIvId },
      data: {
        llmDraft: {
          sections: Object.fromEntries(
            outcomes.filter((o) => o.ok).map((o) => [o.key, o.content]),
          ),
          failedSections: summary.failedKeys,
          citations: summary.citations,
          recommendsLegalReview: true,
        } as any,
        llmDraftedAt: now,
        llmConfidence: summary.confidence,
        triggerRunId: null,
        version: { increment: 1 },
      },
    });

    logger.info('Annex IV draft saved', { annexIvId });

    return {
      success: true,
      annexIvId,
      confidence: summary.confidence,
      sectionsDrafted: summary.succeededKeys.length,
      sectionsFailed: summary.failedKeys,
      recommendsLegalReview: true,
    };
  },
  onFailure: async ({ payload, error }) => {
    try {
      await db.annexIvDocument.update({
        where: { id: payload.annexIvId },
        data: { triggerRunId: null },
      });
      logger.info('Cleared triggerRunId after terminal failure', {
        annexIvId: payload.annexIvId,
        error: error instanceof Error ? error.message : String(error),
      });
    } catch (err) {
      logger.error('Failed to clear triggerRunId in onFailure', {
        annexIvId: payload.annexIvId,
        cleanupError: err instanceof Error ? err.message : String(err),
      });
    }
  },
});
