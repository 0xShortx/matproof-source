import { db } from '@matproof/db';
import { aiModel, frontierStructured } from '@matproof/ai';
import { logger, queue, schemaTask, tags } from '@trigger.dev/sdk';
import { generateObject } from 'ai';
import { z } from 'zod';

import { resolveAiRouting } from '../../ai/confidential-routing';
import { findGlobalComplianceReference } from '../../vector-store/lib/core/find-similar';

const CONFORMITY_CHECKLIST_TASK_ID = 'ai-system-conformity-checklist' as const;

const conformityStepSchema = z.object({
  title: z.string().describe('Short title of the conformity step'),
  description: z
    .string()
    .describe('Detailed description of what this step requires'),
  articleReference: z
    .string()
    .describe('EU AI Act article reference (e.g., "Art. 9")'),
  evidenceRequired: z
    .array(z.string())
    .describe('List of evidence documents or artifacts needed'),
  priority: z
    .enum(['critical', 'high', 'medium', 'low'])
    .describe('Priority level for this step'),
});

const conformityChecklistResultSchema = z.object({
  steps: z
    .array(conformityStepSchema)
    .describe('Ordered list of conformity assessment steps'),
});

const conformityPayloadSchema = z.object({
  aiSystemId: z.string(),
  organizationId: z.string(),
  riskCategory: z.string(),
  annexIiiCategory: z.string().nullable().optional(),
  systemName: z.string(),
  systemDescription: z.string(),
  isGpaiModel: z.boolean().optional(),
  gpaiHasSystemicRisk: z.boolean().optional(),
});

const SYSTEM_PROMPT = `You are an EU AI Act conformity assessment expert. Generate a comprehensive conformity assessment checklist for high-risk AI systems under Regulation (EU) 2024/1689.

The checklist MUST cover all of the following mandatory requirements for high-risk AI systems:

1. **Risk Management System (Art. 9):** Establish and maintain a risk management system throughout the AI system lifecycle. Identify and analyze known/foreseeable risks, estimate and evaluate risks, adopt risk management measures, test to ensure appropriate and targeted measures.

2. **Data and Data Governance (Art. 10):** Training, validation, and testing data sets shall be subject to appropriate data governance and management practices. Data sets must be relevant, sufficiently representative, free of errors, and complete. Bias examination and mitigation.

3. **Technical Documentation (Art. 11):** Draw up technical documentation before placing on market or putting into service. Documentation shall demonstrate compliance and provide sufficient information for assessment. Keep documentation up-to-date.

4. **Record-Keeping (Art. 12):** High-risk AI systems shall technically allow automatic recording of events (logs). Logging capabilities shall ensure traceability of system functioning, enable monitoring, and facilitate post-market monitoring.

5. **Transparency and Provision of Information (Art. 13):** Design for sufficient transparency to enable deployers to interpret output and use appropriately. Provide instructions for use with concise, complete, correct, and clear information.

6. **Human Oversight (Art. 14):** Design to allow effective oversight by natural persons during use. Human oversight measures shall enable the individual to fully understand capabilities and limitations, properly monitor operation, and be able to decide not to use or intervene.

7. **Accuracy, Robustness and Cybersecurity (Art. 15):** Achieve appropriate levels of accuracy, robustness, and cybersecurity. Technical and organizational measures to address errors, faults, or inconsistencies. Resilient against unauthorized third-party manipulation.

8. **Quality Management System (Art. 17):** Establish a quality management system ensuring compliance. Include strategy for regulatory compliance, design and development procedures, testing and validation procedures, technical specifications and standards.

9. **Conformity Assessment (Art. 43):** Complete the applicable conformity assessment procedure. Internal control (Annex VI) for most high-risk systems. Third-party assessment for biometric systems and critical infrastructure safety components.

Generate specific, actionable steps tailored to the AI system's purpose and Annex III category. Each step should include concrete evidence requirements.

For priority:
- critical: Legal requirement that must be met before deployment
- high: Important requirement with significant compliance impact
- medium: Standard requirement that should be addressed
- low: Recommended best practice`;

export const conformityChecklistTask = schemaTask({
  id: CONFORMITY_CHECKLIST_TASK_ID,
  queue: queue({ name: 'ai-system-classification', concurrencyLimit: 5 }),
  schema: conformityPayloadSchema,
  retry: {
    maxAttempts: 3,
    factor: 2,
    minTimeoutInMs: 1000,
    maxTimeoutInMs: 10000,
  },
  maxDuration: 1000 * 60 * 5, // 5 minutes
  run: async (payload) => {
    const {
      aiSystemId,
      organizationId,
      riskCategory,
      annexIiiCategory,
      systemName,
      systemDescription,
    } = payload;
    await tags.add([`org:${organizationId}`]);

    logger.info('Starting conformity checklist generation', {
      aiSystemId,
      riskCategory,
      annexIiiCategory,
    });

    // Verify AI system exists
    const aiSystem = await db.aiSystem.findFirst({
      where: { id: aiSystemId, organizationId },
      select: { id: true, name: true },
    });

    if (!aiSystem) {
      throw new Error(
        `AI System ${aiSystemId} not found in organization ${organizationId}`,
      );
    }

    const gpaiSection = payload.isGpaiModel
      ? [
          ``,
          `IMPORTANT: This AI system uses a General-Purpose AI (GPAI) model.`,
          payload.gpaiHasSystemicRisk
            ? `The GPAI model has been classified as having SYSTEMIC RISK.`
            : `The GPAI model has NOT been classified as having systemic risk.`,
          ``,
          `You MUST also include steps for GPAI obligations:`,
          `- Art. 53(1)(a): GPAI technical documentation (Annex XI)`,
          `- Art. 53(1)(b): Information for downstream providers (Annex XII)`,
          `- Art. 53(1)(c): Copyright compliance policy (DSM Directive)`,
          `- Art. 53(1)(d): Training data content summary (public)`,
          payload.gpaiHasSystemicRisk
            ? [
                `- Art. 55(1)(a): Model evaluation using standardised protocols + adversarial testing (red-teaming)`,
                `- Art. 55(1)(b): Systemic risk assessment and mitigation at Union level`,
                `- Art. 55(1)(c): Serious incident tracking and reporting to AI Office`,
                `- Art. 55(1)(d): Adequate cybersecurity protection for model and infrastructure`,
              ].join('\n')
            : null,
        ]
          .filter(Boolean)
          .join('\n')
      : '';

    const userPrompt = [
      `Generate a conformity assessment checklist for the following high-risk AI system:`,
      ``,
      `Name: ${systemName}`,
      `Description: ${systemDescription || 'Not provided'}`,
      `Risk Category: ${riskCategory.replace(/_/g, ' ')}`,
      annexIiiCategory
        ? `Annex III Category: ${annexIiiCategory.replace(/_/g, ' ')}`
        : null,
      gpaiSection || null,
      ``,
      `Generate comprehensive, tailored conformity assessment steps covering all mandatory requirements (Art. 9, 10, 11, 12, 13, 14, 15, 17, 43).`,
      payload.isGpaiModel
        ? `Also include GPAI model obligations (Art. 53${payload.gpaiHasSystemicRisk ? ', 55' : ''}).`
        : null,
      `Each step must include specific evidence requirements relevant to this type of AI system.`,
    ]
      .filter(Boolean)
      .join('\n');

    // §1.6 — retrieve EU AI Act statute text from the global compliance
    // index so steps cite real article wording and concrete obligations
    // (Annex IV docs, evidence requirements) rather than model-memorized
    // approximations. Graceful degrade on retrieval failure.
    const retrievalQuestion = [
      'EU AI Act conformity assessment requirements for high-risk AI system.',
      annexIiiCategory
        ? `Annex III category: ${annexIiiCategory.replace(/_/g, ' ')}.`
        : null,
      'Art. 9 risk management, Art. 10 data governance, Art. 11 technical documentation (Annex IV),',
      'Art. 12 record-keeping, Art. 13 transparency, Art. 14 human oversight,',
      'Art. 15 accuracy robustness cybersecurity, Art. 17 quality management system,',
      'Art. 43 conformity assessment procedure (Annex VI internal control vs Annex VII notified body).',
      payload.isGpaiModel
        ? `GPAI obligations under Art. 53 (Annex XI documentation, Annex XII downstream info)${payload.gpaiHasSystemicRisk ? ' and Art. 55 systemic risk (red-teaming, incident reporting, cybersecurity)' : ''}.`
        : null,
    ]
      .filter(Boolean)
      .join(' ');

    const statuteChunks = await findGlobalComplianceReference(
      retrievalQuestion,
      payload.organizationId,
      { framework: 'ai-act', topK: 12 },
    );

    const statuteSection =
      statuteChunks.length > 0
        ? [
            '',
            '## Relevant statute text (retrieved from knowledge base)',
            '',
            'Ground each checklist step in the verbatim article text below. When the text specifies a concrete obligation, evidence type, or threshold, surface it in the step description and evidence requirements.',
            '',
            ...statuteChunks.map(
              (c) =>
                `### ${c.documentName ?? c.sourceId} (score ${c.score.toFixed(2)})\n\n${c.content}`,
            ),
          ].join('\n')
        : '';

    const fullPrompt = userPrompt + statuteSection;

    logger.info('Retrieved statute chunks for conformity checklist', {
      aiSystemId,
      chunkCount: statuteChunks.length,
      topScore: statuteChunks[0]?.score,
      promptCharsBefore: userPrompt.length,
      promptCharsAfter: fullPrompt.length,
    });

    // gpt-4o (not -mini) for the same reason as fria-generator:
    // complex structured-output schemas occasionally fail strict
    // validation under gpt-4o-mini. Caught on prod 2026-05-24 with
    // fria-generator (AI_NoObjectGeneratedError). Same pattern applies
    // here — defensive consistency, ~$0.01/run is fine.
    const routing = await resolveAiRouting(payload.organizationId);

    const result = await generateObject({
      model: frontierStructured(routing), // confidential → enclave kimi (reasoning off); standard → Anthropic
      schema: conformityChecklistResultSchema,
      system: SYSTEM_PROMPT,
      prompt: fullPrompt,
      experimental_telemetry: {
        isEnabled: true,
        functionId: 'ai-system-conformity-checklist',
      },
    });

    const { steps } = result.object;

    logger.info('Generated conformity checklist', {
      aiSystemId,
      stepCount: steps.length,
    });

    // Transform steps to include id and completed fields for the assessment model
    const stepsWithMeta = steps.map((step, index) => ({
      id: `step_${index + 1}`,
      ...step,
      completed: false,
      completedAt: null,
    }));

    // Upsert: create if not exists, update steps if exists
    const existingAssessment = await db.aiConformityAssessment.findFirst({
      where: { aiSystemId, organizationId },
      select: { id: true },
      orderBy: { createdAt: 'desc' },
    });

    let assessment;

    if (existingAssessment) {
      // Clear triggerRunId here so the UI's /run-status polling sees
      // the run completed and the badge resolves. Matching cleanup on
      // failure lives in the onFailure hook below.
      assessment = await db.aiConformityAssessment.update({
        where: { id: existingAssessment.id },
        data: {
          steps: stepsWithMeta as any,
          status: 'not_started',
          triggerRunId: null,
        },
      });

      logger.info('Updated existing conformity assessment', {
        assessmentId: existingAssessment.id,
        aiSystemId,
      });
    } else {
      assessment = await db.aiConformityAssessment.create({
        data: {
          aiSystemId,
          organizationId,
          assessmentType: 'internal',
          status: 'not_started',
          steps: stepsWithMeta as any,
        },
      });

      logger.info('Created new conformity assessment', {
        assessmentId: assessment.id,
        aiSystemId,
      });
    }

    // Update the AI system's conformity status
    await db.aiSystem.update({
      where: { id: aiSystemId },
      data: {
        conformityStatus: 'not_started',
        lastAssessedAt: new Date(),
      },
    });

    return {
      success: true,
      aiSystemId,
      assessmentId: assessment.id,
      stepCount: stepsWithMeta.length,
    };
  },
  // Fires once after all retries exhaust. Clear triggerRunId on the
  // most recent assessment for this aiSystem so the UI's /run-status
  // sees isCompleted=true + isSuccess=false and surfaces the error
  // instead of spinning forever. Mirror of fria-generator-task.
  onFailure: async ({ payload, error }) => {
    try {
      const assessment = await db.aiConformityAssessment.findFirst({
        where: {
          aiSystemId: payload.aiSystemId,
          organizationId: payload.organizationId,
        },
        select: { id: true },
        orderBy: { createdAt: 'desc' },
      });
      if (assessment) {
        await db.aiConformityAssessment.update({
          where: { id: assessment.id },
          data: { triggerRunId: null },
        });
        logger.info('Cleared triggerRunId after terminal failure', {
          assessmentId: assessment.id,
          aiSystemId: payload.aiSystemId,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    } catch (err) {
      logger.error('Failed to clear triggerRunId in onFailure', {
        aiSystemId: payload.aiSystemId,
        cleanupError: err instanceof Error ? err.message : String(err),
      });
    }
  },
});
