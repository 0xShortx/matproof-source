import { db } from '@matproof/db';
import { aiModel } from '@matproof/ai';
import { resolveAiRouting } from '../../ai/confidential-routing';
import { logger, queue, schemaTask, tags } from '@trigger.dev/sdk';
import { generateObject } from 'ai';
import { z } from 'zod';

/**
 * CSRD Double Materiality Assessment (DMA) - AI Suggestion Task
 *
 * Analyses completed vendor questionnaire responses and suggests which ESRS
 * topics are material for the organization's DMA, per ESRS 1 sections 43-99.
 *
 * Triggered after a questionnaire is submitted — aggregates answers and uses
 * GPT-4o-mini to map them to the 10 ESRS topical standards (E1-E5, S1-S4, G1).
 *
 * Output is stored as `aiSuggestion` (Json) on CsrdDmaAssessment for human review.
 * The AI suggestion is advisory only — the user confirms/adjusts before finalizing.
 */

const DMA_SUGGESTION_TASK_ID = 'csrd-dma-materiality-suggestion' as const;

const dmaSuggestionResultSchema = z.object({
  materialTopics: z.array(
    z.object({
      esrsStandard: z
        .enum(['E1', 'E2', 'E3', 'E4', 'E5', 'S1', 'S2', 'S3', 'S4', 'G1'])
        .describe('ESRS topical standard identifier'),
      isMaterial: z.boolean().describe('Whether this topic is assessed as material'),
      impactSeverity: z
        .enum(['critical', 'significant', 'moderate', 'low', 'negligible'])
        .describe('Severity of actual/potential impact (ESRS 1 section 48)'),
      financialRelevance: z
        .enum(['high', 'medium', 'low', 'negligible'])
        .describe('Financial materiality - risks/opportunities (ESRS 1 section 49)'),
      reasoning: z
        .string()
        .describe('Brief justification referencing specific questionnaire responses'),
    }),
  ),
  overallRiskLevel: z
    .enum(['critical', 'high', 'medium', 'low'])
    .describe('Overall ESG risk level across all topics'),
  summary: z
    .string()
    .describe(
      'Executive summary of the materiality assessment (2-4 sentences)',
    ),
});

const dmaSuggestionPayloadSchema = z.object({
  questionnaireId: z.string(),
  organizationId: z.string(),
  vendorId: z.string(),
});

const SYSTEM_PROMPT = `You are an ESRS Double Materiality Assessment expert. Your task is to analyze vendor ESG questionnaire responses and determine which ESRS topical standards are material.

ESRS Topical Standards:
- E1: Climate change (GHG emissions, energy, climate risks/opportunities)
- E2: Pollution (air, water, soil, substances of concern)
- E3: Water and marine resources (water consumption, marine impact)
- E4: Biodiversity and ecosystems (land use, species impact, deforestation)
- E5: Resource use and circular economy (waste, recycling, resource efficiency)
- S1: Own workforce (working conditions, equal treatment, health & safety)
- S2: Workers in the value chain (supply chain labor practices)
- S3: Affected communities (indigenous rights, land rights, community impact)
- S4: Consumers and end-users (product safety, data privacy, responsible marketing)
- G1: Business conduct (anti-corruption, lobbying, payment practices, whistleblowing)

Double Materiality means assessing BOTH:
1. Impact materiality (ESRS 1 section 48): How the company's activities affect people and the environment
2. Financial materiality (ESRS 1 section 49): How sustainability matters create risks/opportunities for the company

A topic is material if it is material from EITHER perspective.

Rules:
- Base your assessment strictly on the questionnaire responses provided
- If a question about GHG emissions shows >1,000 tCO2e, E1 is almost certainly material
- If labor or working conditions concerns are flagged, S1 and S2 are likely material
- Anti-corruption policy gaps strongly indicate G1 materiality
- Be conservative: if evidence is ambiguous, lean toward "material" (precautionary principle)
- Provide specific reasoning that references the actual questionnaire answers`;

export const dmaSuggestionTask = schemaTask({
  id: DMA_SUGGESTION_TASK_ID,
  queue: queue({ name: 'csrd-dma', concurrencyLimit: 3 }),
  schema: dmaSuggestionPayloadSchema,
  retry: {
    maxAttempts: 3,
    factor: 2,
    minTimeoutInMs: 1000,
    maxTimeoutInMs: 10000,
  },
  maxDuration: 1000 * 60 * 5, // 5 minutes
  run: async (payload) => {
    const { questionnaireId, organizationId, vendorId } = payload;
    await tags.add([`org:${organizationId}`]);

    logger.info('Starting DMA materiality suggestion', {
      questionnaireId,
      organizationId,
      vendorId,
    });

    // Fetch questionnaire with all responses
    const questionnaire = await db.csrdVendorQuestionnaire.findFirst({
      where: { id: questionnaireId, organizationId },
      select: {
        id: true,
        questionnaireType: true,
        reportingYear: true,
        responses: {
          select: {
            questionKey: true,
            questionText: true,
            esrsRef: true,
            answerText: true,
            answerNumeric: true,
            answerBoolean: true,
            answerUnit: true,
            answerOptions: true,
          },
        },
      },
    });

    if (!questionnaire) {
      throw new Error(
        `Questionnaire ${questionnaireId} not found in organization ${organizationId}`,
      );
    }

    if (questionnaire.responses.length === 0) {
      logger.warn('Questionnaire has no responses, skipping DMA suggestion', {
        questionnaireId,
      });
      return {
        success: false,
        questionnaireId,
        reason: 'No questionnaire responses to analyze',
      };
    }

    // Build a summary of question/answer pairs for the LLM
    const responseSummary = questionnaire.responses
      .map((r) => {
        const answer = r.answerText
          ?? (r.answerNumeric != null
            ? `${r.answerNumeric}${r.answerUnit ? ` ${r.answerUnit}` : ''}`
            : r.answerBoolean != null
              ? (r.answerBoolean ? 'Yes' : 'No')
              : r.answerOptions.length > 0
                ? r.answerOptions.join(', ')
                : 'No answer provided');

        const esrsTag = r.esrsRef ? ` [${r.esrsRef}]` : '';
        return `Q: ${r.questionText}${esrsTag}\nA: ${answer}`;
      })
      .join('\n\n');

    const userPrompt = [
      `Analyze the following vendor ESG questionnaire responses and determine which ESRS topics are material.`,
      ``,
      `Questionnaire type: ${questionnaire.questionnaireType.replace(/_/g, ' ')}`,
      `Reporting year: ${questionnaire.reportingYear}`,
      `Total responses: ${questionnaire.responses.length}`,
      ``,
      `--- Questionnaire Responses ---`,
      ``,
      responseSummary,
      ``,
      `--- End of Responses ---`,
      ``,
      `Assess all 10 ESRS topical standards (E1-E5, S1-S4, G1). For each, determine materiality from both impact and financial perspectives.`,
    ].join('\n');

    // Confidential AI Mode: route this org's data to the attested enclave
    // rather than OpenAI/Anthropic. It is opt-in per call-site, so it has to
    // be resolved here or the module's promise silently does not hold.
    const routing = await resolveAiRouting(organizationId);

    const result = await generateObject({
      model: aiModel('fast', routing),
      schema: dmaSuggestionResultSchema,
      system: SYSTEM_PROMPT,
      prompt: userPrompt,
      experimental_telemetry: {
        isEnabled: true,
        functionId: 'csrd-dma-suggestion',
      },
    });

    const suggestion = result.object;

    logger.info('DMA suggestion result', {
      questionnaireId,
      materialCount: suggestion.materialTopics.filter((t) => t.isMaterial)
        .length,
      overallRiskLevel: suggestion.overallRiskLevel,
    });

    // Upsert the DMA assessment with the AI suggestion
    await db.csrdDmaAssessment.upsert({
      where: {
        organizationId_reportingYear: {
          organizationId,
          reportingYear: questionnaire.reportingYear,
        },
      },
      create: {
        organizationId,
        reportingYear: questionnaire.reportingYear,
        aiSuggestion: suggestion as any,
      },
      update: {
        aiSuggestion: suggestion as any,
      },
    });

    logger.info('Saved DMA AI suggestion', {
      questionnaireId,
      organizationId,
      reportingYear: questionnaire.reportingYear,
    });

    return {
      success: true,
      questionnaireId,
      organizationId,
      reportingYear: questionnaire.reportingYear,
      materialTopics: suggestion.materialTopics
        .filter((t) => t.isMaterial)
        .map((t) => t.esrsStandard),
      overallRiskLevel: suggestion.overallRiskLevel,
      summary: suggestion.summary,
    };
  },
});
