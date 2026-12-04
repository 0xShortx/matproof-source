import { db } from '@matproof/db';
import { aiModel } from '@matproof/ai';
import { resolveAiRouting } from '../../ai/confidential-routing';
import { logger, queue, schemaTask, tags } from '@trigger.dev/sdk';
import { generateObject } from 'ai';
import { z } from 'zod';

// --- Payload schema ---

const vendorCriticalityPayload = z.object({
  vendorId: z.string(),
  organizationId: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.string().optional(),
  servicesProvided: z.string().nullable().optional(),
  dataProcessingCountry: z.string().nullable().optional(),
  hasSubOutsourcing: z.boolean().optional(),
  website: z.string().nullable().optional(),
});

// --- Result schema ---

const criticalityResultSchema = z.object({
  suggestedCriticality: z.enum(['critical', 'important', 'standard']),
  confidence: z.number().min(0).max(1),
  reasoning: z.string().describe('Brief explanation of the classification rationale'),
  criticalityFactors: z
    .array(z.string())
    .describe('Factors that contributed to the criticality assessment'),
  regulatoryReferences: z
    .array(z.string())
    .describe('Relevant DORA articles and RTS references'),
  riskIndicators: z
    .array(z.string())
    .describe('Specific risk indicators identified'),
  recommendedActions: z
    .array(z.string())
    .describe('Recommended actions based on the classification'),
});

// --- System prompt ---

const DORA_CRITICALITY_SYSTEM_PROMPT = `You are a DORA (Digital Operational Resilience Act - Regulation EU 2022/2554) ICT third-party provider classification expert. Your task is to classify ICT service providers according to their criticality level as defined by DORA.

## Classification Rules

### Critical ICT Third-Party Providers (Art. 31)
A provider is classified as CRITICAL when:
- The provider supports critical or important functions of financial entities
- The provider's failure would cause systemic risk to the financial sector
- There is high concentration risk (many financial entities depend on this provider)
- The provider is difficult to substitute (limited alternatives, high migration complexity)
- The provider processes, stores, or has access to sensitive financial data at scale
- The provider is designated as critical by European Supervisory Authorities (ESAs)

Examples: Major cloud providers (AWS, Azure, GCP) hosting core banking, SWIFT, major payment processors, core banking system vendors, market data providers.

Regulatory reference: DORA Art. 31, ESA designation criteria under Art. 31(6).

### Important ICT Third-Party Providers
A provider is classified as IMPORTANT when:
- The provider supports important (but not the most critical) business functions
- Disruption would cause significant but not systemic impact
- Some substitutability exists but with moderate effort
- The provider processes business-sensitive data
- Contractual arrangements require enhanced oversight under Art. 28-30

Examples: Secondary cloud services, specialized analytics platforms, HR systems with employee data, CRM systems, communication platforms, cybersecurity tool vendors.

Regulatory reference: DORA Art. 28(1)(a), RTS on ICT risk management.

### Standard ICT Third-Party Providers
A provider is classified as STANDARD when:
- The provider supports non-critical, easily replaceable functions
- Disruption would have minimal business impact
- Many alternatives are readily available
- Limited or no access to sensitive data
- Standard contractual terms are sufficient

Examples: Office productivity tools, marketing automation, general project management, website hosting for non-critical content.

## Assessment Factors (per DORA Art. 28 and ESA Guidelines)
1. **Substitutability** - How easily can the provider be replaced?
2. **Concentration risk** - How many critical functions depend on this provider?
3. **Data sensitivity** - What type and volume of data does the provider access?
4. **Business impact** - What happens if the provider fails for 24h? 1 week?
5. **Sub-outsourcing** - Does the provider sub-outsource to other parties?
6. **Geographic risk** - Where is data processed? Are there jurisdictional risks?
7. **Interconnectedness** - How deeply integrated is the provider into operations?

Be conservative: if indicators suggest higher criticality, classify accordingly. Financial regulators expect thorough assessment.`;

// --- Task ---

export const vendorCriticalityClassificationTask = schemaTask({
  id: 'vendor-dora-criticality-classification',
  queue: queue({ name: 'vendor-classification', concurrencyLimit: 5 }),
  schema: vendorCriticalityPayload,
  retry: {
    maxAttempts: 3,
    factor: 2,
    minTimeoutInMs: 1000,
    maxTimeoutInMs: 10000,
  },
  maxDuration: 1000 * 60 * 5,
  run: async (payload) => {
    const {
      vendorId,
      organizationId,
      name,
      description,
      category,
      servicesProvided,
      dataProcessingCountry,
      hasSubOutsourcing,
      website,
    } = payload;
    await tags.add([`org:${organizationId}`]);

    logger.info('Starting DORA vendor criticality classification', {
      vendorId,
      name,
    });

    // Verify vendor exists
    const vendor = await db.vendor.findFirst({
      where: { id: vendorId, organizationId },
      select: { id: true, name: true },
    });

    if (!vendor) {
      throw new Error(
        `Vendor ${vendorId} not found in organization ${organizationId}`,
      );
    }

    const userPrompt = [
      `Classify the following ICT third-party provider under DORA:`,
      ``,
      `Provider Name: ${name}`,
      `Description: ${description || 'Not provided'}`,
      category ? `Category: ${category.replace(/_/g, ' ')}` : null,
      servicesProvided ? `Services Provided: ${servicesProvided}` : null,
      dataProcessingCountry
        ? `Data Processing Country: ${dataProcessingCountry}`
        : null,
      hasSubOutsourcing !== undefined
        ? `Has Sub-outsourcing: ${hasSubOutsourcing ? 'Yes' : 'No'}`
        : null,
      website ? `Website: ${website}` : null,
      ``,
      `Assess the criticality level and provide your reasoning with regulatory references.`,
    ]
      .filter(Boolean)
      .join('\n');

    // Confidential AI Mode: route this org's data to the attested enclave
    // rather than OpenAI/Anthropic. It is opt-in per call-site, so it has to
    // be resolved here or the module's promise silently does not hold.
    const routing = await resolveAiRouting(payload.organizationId);

    const { object: classification } = await generateObject({
      model: aiModel('balanced', routing),
      schema: criticalityResultSchema,
      system: DORA_CRITICALITY_SYSTEM_PROMPT,
      prompt: userPrompt,
      experimental_telemetry: {
        isEnabled: true,
        functionId: 'vendor-dora-criticality',
      },
    });

    logger.info('DORA criticality classification complete', {
      vendorId,
      suggestedCriticality: classification.suggestedCriticality,
      confidence: classification.confidence,
    });

    // Store classification suggestion on vendor
    await db.vendor.update({
      where: { id: vendorId },
      data: {
        doraCriticalitySuggestion: {
          suggestedCriticality: classification.suggestedCriticality,
          confidence: classification.confidence,
          reasoning: classification.reasoning,
          criticalityFactors: classification.criticalityFactors,
          regulatoryReferences: classification.regulatoryReferences,
          riskIndicators: classification.riskIndicators,
          recommendedActions: classification.recommendedActions,
          classifiedAt: new Date().toISOString(),
        },
        doraClassificationConfidence: classification.confidence,
      },
    });

    logger.info('DORA criticality suggestion saved', { vendorId });

    return {
      success: true,
      vendorId,
      suggestedCriticality: classification.suggestedCriticality,
      confidence: classification.confidence,
      reasoning: classification.reasoning,
    };
  },
});
