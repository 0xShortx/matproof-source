import { db } from '@matproof/db';
import { aiModel } from '@matproof/ai';
import { resolveAiRouting } from '../../ai/confidential-routing';
import { logger, queue, schemaTask, tags } from '@trigger.dev/sdk';
import { generateObject } from 'ai';
import { z } from 'zod';

const AI_SYSTEM_CLASSIFICATION_TASK_ID = 'ai-system-auto-classify' as const;

const classificationResultSchema = z.object({
  riskCategory: z.enum([
    'prohibited',
    'high_risk',
    'limited_risk',
    'minimal_risk',
  ]),
  annexIiiCategory: z.enum([
    'none',
    'biometric',
    'critical_infrastructure',
    'education_vocational',
    'employment_workers',
    'essential_services',
    'law_enforcement',
    'migration_asylum',
    'justice_democracy',
  ]),
  confidence: z
    .number()
    .min(0)
    .max(1)
    .describe('Confidence score between 0 and 1'),
  reasoning: z
    .string()
    .describe('Brief explanation of the classification rationale'),
  prohibitedIndicators: z
    .array(z.string())
    .describe('Indicators that suggest the system may be prohibited under Art. 5'),
  highRiskIndicators: z
    .array(z.string())
    .describe('Indicators that suggest high-risk classification under Art. 6 / Annex III'),
  transparencyObligations: z
    .array(z.string())
    .describe('Applicable transparency obligations under Art. 50'),
});

const classificationPayloadSchema = z.object({
  aiSystemId: z.string(),
  organizationId: z.string(),
  name: z.string(),
  description: z.string(),
  purpose: z.string().nullable().optional(),
  providerType: z.string().nullable().optional(),
});

const SYSTEM_PROMPT = `You are an EU AI Act classification expert. Your task is to classify AI systems according to Regulation (EU) 2024/1689.

Classification rules:

**Prohibited AI practices (Art. 5):**
- Social scoring by public authorities
- Exploitation of vulnerabilities of specific groups (age, disability, social/economic situation)
- Real-time remote biometric identification in publicly accessible spaces for law enforcement (with narrow exceptions)
- Subliminal manipulation causing harm
- Emotion recognition in workplace and education (with narrow exceptions)
- Untargeted scraping of facial images from internet/CCTV for facial recognition databases
- Biometric categorization to infer sensitive attributes (race, political opinions, religion, sexual orientation)

**High-risk AI systems (Art. 6 + Annex III):**
- Biometrics: remote biometric identification, emotion recognition, biometric categorization
- Critical infrastructure: safety components of road traffic, water/gas/heating/electricity supply
- Education & vocational training: admission, assessment, monitoring of students, exam proctoring
- Employment & workers: recruitment, selection, HR decisions, task allocation, performance monitoring, termination
- Essential services: credit scoring, insurance pricing, emergency services dispatch
- Law enforcement: risk assessment, polygraphs, evidence evaluation, profiling, crime prediction
- Migration & asylum: risk assessment, document authenticity, application processing
- Justice & democracy: legal research assistance, judicial decision influence, election influence

**Limited-risk AI (Art. 50 - transparency obligations):**
- AI systems interacting directly with natural persons (chatbots, virtual assistants)
- Emotion recognition or biometric categorization systems
- AI-generated or manipulated content (deepfakes, synthetic text/audio/image/video)

**Minimal-risk AI:**
- All other AI systems not falling into the above categories (e.g., spam filters, AI-enabled video games, inventory management)

For annexIiiCategory, use 'none' if the system is NOT high-risk. If it IS high-risk, select the most appropriate Annex III category.

Be conservative: if there are indicators of higher risk, classify accordingly. Provide clear reasoning.`;

export const aiSystemClassificationTask = schemaTask({
  id: AI_SYSTEM_CLASSIFICATION_TASK_ID,
  queue: queue({ name: 'ai-system-classification', concurrencyLimit: 5 }),
  schema: classificationPayloadSchema,
  retry: {
    maxAttempts: 3,
    factor: 2,
    minTimeoutInMs: 1000,
    maxTimeoutInMs: 10000,
  },
  maxDuration: 1000 * 60 * 5, // 5 minutes
  run: async (payload) => {
    const { aiSystemId, organizationId, name, description, purpose, providerType } = payload;
    await tags.add([`org:${organizationId}`]);

    logger.info('Starting AI system classification', {
      aiSystemId,
      name,
    });

    // Verify the AI system exists
    const aiSystem = await db.aiSystem.findFirst({
      where: { id: aiSystemId, organizationId },
      select: { id: true, name: true },
    });

    if (!aiSystem) {
      throw new Error(
        `AI System ${aiSystemId} not found in organization ${organizationId}`,
      );
    }

    // Build the prompt with system details
    const userPrompt = [
      `Classify the following AI system:`,
      ``,
      `Name: ${name}`,
      `Description: ${description || 'Not provided'}`,
      purpose ? `Purpose: ${purpose}` : null,
      providerType ? `Provider Type: ${providerType.replace(/_/g, ' ')}` : null,
      ``,
      `Provide your classification with confidence score, reasoning, and all relevant indicators.`,
    ]
      .filter(Boolean)
      .join('\n');

    // Confidential AI Mode: route this org's data to the attested enclave
    // rather than OpenAI/Anthropic. It is opt-in per call-site, so it has to
    // be resolved here or the module's promise silently does not hold.
    const routing = await resolveAiRouting(organizationId);

    const result = await generateObject({
      model: aiModel('fast', routing),
      schema: classificationResultSchema,
      system: SYSTEM_PROMPT,
      prompt: userPrompt,
      experimental_telemetry: {
        isEnabled: true,
        functionId: 'ai-system-classification',
      },
    });

    const classification = result.object;

    logger.info('Classification result', {
      aiSystemId,
      riskCategory: classification.riskCategory,
      annexIiiCategory: classification.annexIiiCategory,
      confidence: classification.confidence,
    });

    // Store the classification suggestion on the AI system
    await db.aiSystem.update({
      where: { id: aiSystemId },
      data: {
        classificationSuggestion: classification as any,
        classificationConfidence: classification.confidence,
      },
    });

    logger.info('Saved classification suggestion', { aiSystemId });

    // If high-risk, chain-trigger the conformity checklist task
    if (classification.riskCategory === 'high_risk') {
      const { tasks } = await import('@trigger.dev/sdk/v3');

      logger.info('High-risk system detected, triggering conformity checklist', {
        aiSystemId,
      });

      await tasks
        .trigger('ai-system-conformity-checklist', {
          aiSystemId,
          organizationId,
          riskCategory: classification.riskCategory,
          annexIiiCategory:
            classification.annexIiiCategory === 'none'
              ? null
              : classification.annexIiiCategory,
          systemName: name,
          systemDescription: description,
        })
        .catch((err) => {
          logger.warn('Failed to trigger conformity checklist task', {
            aiSystemId,
            error: err instanceof Error ? err.message : String(err),
          });
        });
    }

    return {
      success: true,
      aiSystemId,
      riskCategory: classification.riskCategory,
      annexIiiCategory: classification.annexIiiCategory,
      confidence: classification.confidence,
      reasoning: classification.reasoning,
    };
  },
});
