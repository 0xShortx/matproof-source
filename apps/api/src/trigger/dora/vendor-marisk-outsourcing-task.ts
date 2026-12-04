import { db } from '@matproof/db';
import { aiModel } from '@matproof/ai';
import { resolveAiRouting } from '../../ai/confidential-routing';
import { logger, queue, schemaTask, tags } from '@trigger.dev/sdk';
import { generateObject } from 'ai';
import { z } from 'zod';

// --- Payload schema ---

const mariskOutsourcingPayload = z.object({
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

const mariskResultSchema = z.object({
  isOutsourcing: z.boolean().describe('Whether this arrangement qualifies as outsourcing under MaRisk AT 9'),
  isMaterial: z.enum(['material', 'non_material', 'not_outsourcing']).describe('Material outsourcing classification under MaRisk AT 9 Tz. 6'),
  confidence: z.number().min(0).max(1),
  reasoning: z.string().describe('Brief explanation of the classification rationale'),
  materialityFactors: z
    .array(z.string())
    .describe('Factors that indicate material outsourcing'),
  regulatoryReferences: z
    .array(z.string())
    .describe('Relevant MaRisk/BaFin references'),
  riskAnalysisRequirements: z
    .array(z.string())
    .describe('Required risk analysis steps based on classification'),
  contractualRequirements: z
    .array(z.string())
    .describe('Minimum contractual requirements for this outsourcing type'),
  monitoringRequirements: z
    .array(z.string())
    .describe('Ongoing monitoring obligations'),
  bafinNotificationRequired: z
    .boolean()
    .describe('Whether BaFin notification is required under AT 9 Tz. 7'),
});

// --- System prompt ---

const MARISK_OUTSOURCING_SYSTEM_PROMPT = `You are a BaFin MaRisk (Mindestanforderungen an das Risikomanagement) outsourcing classification expert. Your task is to classify ICT and business service providers according to MaRisk AT 9 (Outsourcing).

## MaRisk AT 9 — Outsourcing Classification

### Step 1: Is it Outsourcing? (AT 9 Tz. 1-3)
Outsourcing is defined as the commissioning of another company (outsourcing company) to carry out activities and processes in connection with the execution of banking transactions, financial services, or other typical banking services that would otherwise be performed by the institution itself.

NOT outsourcing:
- One-time or occasional procurement of goods/services
- Purchase of standard software licenses
- Procurement of market data (Bloomberg, Reuters)
- Standard utility services (electricity, water)
- Engaging auditors, legal advisors, or consultants for advisory services
- Interbank transactions (correspondent banking)
- Services by central institutions for their network

### Step 2: Is it Material Outsourcing? (AT 9 Tz. 6)
An outsourcing is MATERIAL (wesentliche Auslagerung) when:

**Primary criteria:**
- Activities of major significance to the institution (banking operations, risk management, internal control functions)
- Activities whose deficiency or failure could significantly impair the institution's financial performance, soundness, or continuity of banking services
- Outsourcing of internal control functions (internal audit, compliance, risk management)

**Indicators of materiality (BaFin Rundschreiben 09/2017):**
1. The outsourced activity relates to core banking functions
2. Critical or important operational functions per DORA alignment
3. Processing, storing, or accessing large volumes of customer data
4. The service provider cannot be easily substituted
5. Disruption would prevent compliance with regulatory requirements
6. The outsourced activity requires a banking license if performed internally
7. Direct impact on the institution's risk profile

**Material outsourcing examples:**
- Core banking system operation
- Payment processing infrastructure
- Cloud hosting of critical banking applications
- Customer data processing at scale
- Loan origination or credit scoring systems
- Anti-money laundering (AML) screening
- IT security operations (SOC)

**Non-material outsourcing examples:**
- Office cleaning, catering
- Standard HR administration tools
- Marketing platforms
- General-purpose project management
- Travel booking services
- Non-critical website hosting

### Step 3: Regulatory Obligations by Classification

**Material Outsourcing (wesentliche Auslagerung):**
- Comprehensive risk analysis BEFORE outsourcing (AT 9 Tz. 8)
- Written outsourcing agreement with minimum content per AT 9 Tz. 9
- BaFin notification required (AT 9 Tz. 7)
- Outsourcing register entry required
- Exit strategy required
- Regular performance and risk reviews
- Audit rights for institution and BaFin
- Sub-outsourcing requires prior approval
- Business continuity planning
- Data protection impact assessment
- Board-level oversight

**Non-material Outsourcing:**
- Proportionate risk analysis
- Standard contractual safeguards
- No BaFin notification required
- Include in outsourcing register
- Periodic review proportionate to risk

### Key Regulatory Sources
- MaRisk AT 9 (BaFin Rundschreiben 10/2021)
- BaFin Rundschreiben 09/2017 (Outsourcing to cloud providers)
- EBA Guidelines on Outsourcing (EBA/GL/2019/02)
- DORA alignment (Regulation EU 2022/2554)
- Section 25b KWG (Kreditwesengesetz)

Be conservative: German financial regulators (BaFin) expect thorough materiality assessments. If indicators suggest material outsourcing, classify accordingly.`;

// --- Task ---

export const vendorMariskOutsourcingTask = schemaTask({
  id: 'vendor-marisk-outsourcing-classification',
  queue: queue({ name: 'vendor-classification', concurrencyLimit: 5 }),
  schema: mariskOutsourcingPayload,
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

    logger.info('Starting BaFin MaRisk outsourcing classification', {
      vendorId,
      name,
    });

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
      `Classify the following service provider under BaFin MaRisk AT 9 (Outsourcing):`,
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
      `Determine: (1) Is this outsourcing under MaRisk? (2) If yes, is it material? (3) What are the regulatory obligations?`,
    ]
      .filter(Boolean)
      .join('\n');

    // Confidential AI Mode: route this org's data to the attested enclave
    // rather than OpenAI/Anthropic. It is opt-in per call-site, so it has to
    // be resolved here or the module's promise silently does not hold.
    const routing = await resolveAiRouting(payload.organizationId);

    const { object: classification } = await generateObject({
      model: aiModel('balanced', routing),
      schema: mariskResultSchema,
      system: MARISK_OUTSOURCING_SYSTEM_PROMPT,
      prompt: userPrompt,
      experimental_telemetry: {
        isEnabled: true,
        functionId: 'vendor-marisk-outsourcing',
      },
    });

    logger.info('MaRisk outsourcing classification complete', {
      vendorId,
      isMaterial: classification.isMaterial,
      confidence: classification.confidence,
      bafinNotificationRequired: classification.bafinNotificationRequired,
    });

    // Store alongside DORA suggestion (same JSON field pattern)
    // We store in doraCriticalitySuggestion as a nested object
    const existingSuggestion = await db.vendor.findFirst({
      where: { id: vendorId },
      select: { doraCriticalitySuggestion: true },
    });

    const existing = (existingSuggestion?.doraCriticalitySuggestion as Record<string, any>) ?? {};

    await db.vendor.update({
      where: { id: vendorId },
      data: {
        doraCriticalitySuggestion: {
          ...existing,
          mariskClassification: {
            isOutsourcing: classification.isOutsourcing,
            isMaterial: classification.isMaterial,
            confidence: classification.confidence,
            reasoning: classification.reasoning,
            materialityFactors: classification.materialityFactors,
            regulatoryReferences: classification.regulatoryReferences,
            riskAnalysisRequirements: classification.riskAnalysisRequirements,
            contractualRequirements: classification.contractualRequirements,
            monitoringRequirements: classification.monitoringRequirements,
            bafinNotificationRequired: classification.bafinNotificationRequired,
            classifiedAt: new Date().toISOString(),
          },
        },
      },
    });

    logger.info('MaRisk classification saved', { vendorId });

    return {
      success: true,
      vendorId,
      isOutsourcing: classification.isOutsourcing,
      isMaterial: classification.isMaterial,
      confidence: classification.confidence,
      bafinNotificationRequired: classification.bafinNotificationRequired,
    };
  },
});
