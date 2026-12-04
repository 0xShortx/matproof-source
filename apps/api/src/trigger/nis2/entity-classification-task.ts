import { db } from '@matproof/db';
import { aiModel } from '@matproof/ai';
import { resolveAiRouting } from '../../ai/confidential-routing';
import { logger, queue, schemaTask, tags } from '@trigger.dev/sdk';
import { generateObject } from 'ai';
import { z } from 'zod';

// --- Payload schema ---

const nis2ClassificationPayload = z.object({
  organizationId: z.string(),
  organizationName: z.string(),
  industry: z.string().nullable().optional(),
  teamSize: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  website: z.string().nullable().optional(),
  dataTypes: z.array(z.string()).optional(),
  infrastructure: z.array(z.string()).optional(),
});

// --- Result schema ---

const nis2ClassificationResult = z.object({
  entityType: z.enum(['essential', 'important', 'out_of_scope']),
  sector: z
    .string()
    .describe(
      'The NIS2 sector the organization falls under (e.g., energy, transport, banking, health, digital infrastructure, ICT service management, etc.)',
    ),
  subsector: z
    .string()
    .nullable()
    .describe('Specific subsector if applicable'),
  confidence: z.number().min(0).max(1),
  reasoning: z
    .string()
    .describe('Detailed explanation of the classification rationale'),
  sizeThresholdMet: z
    .boolean()
    .describe(
      'Whether the organization meets the size threshold (>50 employees or >EUR 10M turnover for important, >250 or >EUR 50M for essential)',
    ),
  obligations: z
    .array(z.string())
    .describe('Key NIS2 obligations based on the classification'),
  reportingRequirements: z
    .array(z.string())
    .describe('Incident reporting requirements and deadlines'),
  supervisoryAuthority: z
    .string()
    .nullable()
    .describe('Likely national supervisory authority'),
  penaltyExposure: z
    .string()
    .describe('Maximum penalty exposure based on entity type'),
});

// --- System prompt ---

const NIS2_CLASSIFICATION_SYSTEM_PROMPT = `You are a NIS2 Directive (EU 2022/2555) classification expert. Your task is to determine whether an organization is an "essential entity", "important entity", or "out of scope" under NIS2.

## NIS2 Scope Rules

### Essential Entities (Art. 3(1))
Entities in the following Annex I sectors that EXCEED the medium-sized enterprise threshold (>250 employees OR >EUR 50M turnover AND >EUR 43M balance sheet):
- **Energy**: electricity, oil, gas, hydrogen, district heating
- **Transport**: air, rail, water, road
- **Banking**: credit institutions
- **Financial market infrastructures**: trading venues, CCPs
- **Health**: healthcare providers, EU reference laboratories, pharma R&D, critical medical device manufacturers
- **Drinking water**: suppliers and distributors
- **Waste water**: collection, disposal, treatment
- **Digital infrastructure**: IXPs, DNS providers, TLD registries, cloud computing, data centers, CDNs, trust service providers, public electronic communications networks
- **ICT service management (B2B)**: managed service providers, managed security service providers
- **Public administration**: central government entities
- **Space**: ground-based infrastructure operators

Also essential regardless of size:
- Qualified trust service providers
- TLD name registries and DNS service providers
- Public electronic communications network providers
- Sole providers of a service essential for social/economic activities in a Member State
- Entities identified under the CER Directive (EU 2022/2557)

### Important Entities (Art. 3(2))
Entities in Annex I or Annex II sectors that are at least medium-sized (>50 employees OR >EUR 10M turnover):

**Annex I sectors** (same as above, but meeting only the medium-size threshold, not the large threshold)

**Annex II sectors:**
- **Postal and courier services**
- **Waste management**
- **Chemicals**: manufacture, production, distribution
- **Food**: production, processing, distribution (wholesale + industrial)
- **Manufacturing**: medical devices, computers/electronics, electrical equipment, machinery, motor vehicles, other transport equipment
- **Digital providers**: online marketplaces, online search engines, social networking platforms
- **Research**: research organizations

### Out of Scope
- Micro and small enterprises (<50 employees AND <EUR 10M turnover) unless exception applies
- Entities not in Annex I or Annex II sectors
- National security, defense, law enforcement entities
- Entities exempted by Member State

## Size Thresholds (EU Recommendation 2003/361)
- **Micro**: <10 employees AND <EUR 2M turnover
- **Small**: <50 employees AND <EUR 10M turnover
- **Medium**: <250 employees AND <EUR 50M turnover
- **Large**: >=250 employees OR >=EUR 50M turnover

## Obligations by Entity Type

### Essential Entities:
- Proactive supervision by competent authority
- Incident notification: 24h early warning, 72h incident notification, 1 month final report
- Penalties: up to EUR 10M or 2% of global annual turnover
- Senior management personal liability for non-compliance
- Security audits and inspections by authorities

### Important Entities:
- Reactive supervision (only after incident or evidence of non-compliance)
- Same incident notification timeline as essential entities
- Penalties: up to EUR 7M or 1.4% of global annual turnover
- Senior management personal liability for non-compliance

Both must implement Art. 21 cybersecurity risk-management measures covering: risk analysis, incident handling, business continuity, supply chain security, network security, vulnerability handling, cyber hygiene, cryptography, HR security, access control, asset management.

Be conservative: if indicators suggest the entity might be in scope, classify accordingly. Regulators prefer over-compliance to under-compliance.`;

// --- Task ---

export const nis2EntityClassificationTask = schemaTask({
  id: 'nis2-entity-classification',
  queue: queue({ name: 'nis2-classification', concurrencyLimit: 5 }),
  schema: nis2ClassificationPayload,
  retry: {
    maxAttempts: 3,
    factor: 2,
    minTimeoutInMs: 1000,
    maxTimeoutInMs: 10000,
  },
  maxDuration: 1000 * 60 * 5,
  run: async (payload) => {
    const {
      organizationId,
      organizationName,
      industry,
      teamSize,
      description,
      website,
      dataTypes,
      infrastructure,
    } = payload;
    await tags.add([`org:${organizationId}`]);

    logger.info('Starting NIS2 entity classification', {
      organizationId,
      organizationName,
    });

    // Verify org exists
    const org = await db.organization.findFirst({
      where: { id: organizationId },
      select: { id: true, name: true },
    });

    if (!org) {
      throw new Error(`Organization ${organizationId} not found`);
    }

    // Try to fetch onboarding context for richer classification
    const onboarding = await db.onboarding.findUnique({
      where: { organizationId },
      select: { companyDetails: true },
    });

    const companyDetails = onboarding?.companyDetails as Record<
      string,
      any
    > | null;

    const userPrompt = [
      `Classify the following organization under NIS2 Directive (EU 2022/2555):`,
      ``,
      `Organization Name: ${organizationName}`,
      description ? `Description: ${description}` : null,
      industry ? `Industry: ${industry}` : null,
      teamSize ? `Team Size: ${teamSize} employees` : null,
      website ? `Website: ${website}` : null,
      dataTypes?.length
        ? `Data Types Handled: ${dataTypes.join(', ')}`
        : null,
      infrastructure?.length
        ? `Infrastructure: ${infrastructure.join(', ')}`
        : null,
      companyDetails?.industry
        ? `Industry (from onboarding): ${companyDetails.industry}`
        : null,
      companyDetails?.teamSize
        ? `Exact Team Size: ${companyDetails.teamSize}`
        : null,
      companyDetails?.dataTypes
        ? `Data Categories: ${JSON.stringify(companyDetails.dataTypes)}`
        : null,
      companyDetails?.workArrangement
        ? `Work Arrangement: ${companyDetails.workArrangement}`
        : null,
      ``,
      `Determine the NIS2 entity type, applicable sector, obligations, and penalty exposure.`,
    ]
      .filter(Boolean)
      .join('\n');

    // Confidential AI Mode: route this org's data to the attested enclave
    // rather than OpenAI/Anthropic. It is opt-in per call-site, so it has to
    // be resolved here or the module's promise silently does not hold.
    const routing = await resolveAiRouting(payload.organizationId);

    const { object: classification } = await generateObject({
      model: aiModel('balanced', routing),
      schema: nis2ClassificationResult,
      system: NIS2_CLASSIFICATION_SYSTEM_PROMPT,
      prompt: userPrompt,
      experimental_telemetry: {
        isEnabled: true,
        functionId: 'nis2-entity-classification',
      },
    });

    logger.info('NIS2 classification complete', {
      organizationId,
      entityType: classification.entityType,
      sector: classification.sector,
      confidence: classification.confidence,
    });

    // Store on organization
    await db.organization.update({
      where: { id: organizationId },
      data: {
        nis2Suggestion: {
          entityType: classification.entityType,
          sector: classification.sector,
          subsector: classification.subsector,
          confidence: classification.confidence,
          reasoning: classification.reasoning,
          sizeThresholdMet: classification.sizeThresholdMet,
          obligations: classification.obligations,
          reportingRequirements: classification.reportingRequirements,
          supervisoryAuthority: classification.supervisoryAuthority,
          penaltyExposure: classification.penaltyExposure,
          classifiedAt: new Date().toISOString(),
        },
        nis2Confidence: classification.confidence,
      },
    });

    logger.info('NIS2 classification saved', { organizationId });

    return {
      success: true,
      organizationId,
      entityType: classification.entityType,
      sector: classification.sector,
      confidence: classification.confidence,
      reasoning: classification.reasoning,
    };
  },
});
