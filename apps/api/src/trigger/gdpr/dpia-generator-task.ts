import { db } from '@matproof/db';
import { aiModel, frontierStructured } from '@matproof/ai';
import { resolveAiRouting } from '../../ai/confidential-routing';
import { retrieveComplianceContext } from '../../vector-store/lib/core/retrieve-compliance-context';
import { logger, queue, schemaTask, tags } from '@trigger.dev/sdk';
import { generateObject } from 'ai';
import { z } from 'zod';

// --- Payload schema ---

const dpiaGeneratorPayload = z.object({
  organizationId: z.string(),
  organizationName: z.string(),
  description: z.string().nullable().optional(),
  industry: z.string().nullable().optional(),
  teamSize: z.string().nullable().optional(),
  dataTypes: z.array(z.string()).optional(),
  infrastructure: z.array(z.string()).optional(),
  vendorNames: z.array(z.string()).optional(),
});

// --- Result schema ---

const dpiaResultSchema = z.object({
  dpiaRequired: z.boolean().describe('Whether a DPIA is required under Art. 35'),
  dpiaRequiredReasoning: z
    .string()
    .describe('Why a DPIA is or is not required'),
  processingActivities: z.array(
    z.object({
      name: z.string().describe('Name of the processing activity'),
      purpose: z.string().describe('Purpose of processing'),
      legalBasis: z
        .enum([
          'consent',
          'contract',
          'legal_obligation',
          'vital_interests',
          'public_interest',
          'legitimate_interests',
        ])
        .describe('Suggested legal basis under Art. 6'),
      legalBasisJustification: z
        .string()
        .describe('Why this legal basis applies'),
      dataCategories: z
        .array(z.string())
        .describe('Categories of personal data involved'),
      dataSubjects: z
        .array(z.string())
        .describe('Categories of data subjects'),
      specialCategories: z
        .boolean()
        .describe('Whether special category data (Art. 9) is involved'),
      retentionPeriod: z
        .string()
        .describe('Suggested retention period'),
      riskLevel: z.enum(['high', 'medium', 'low']),
    }),
  ),
  risks: z.array(
    z.object({
      description: z.string().describe('Description of the risk'),
      likelihood: z.enum(['high', 'medium', 'low']),
      severity: z.enum(['high', 'medium', 'low']),
      mitigationMeasures: z
        .array(z.string())
        .describe('Recommended mitigation measures'),
    }),
  ),
  technicalMeasures: z
    .array(z.string())
    .describe('Recommended technical security measures'),
  organizationalMeasures: z
    .array(z.string())
    .describe('Recommended organizational security measures'),
  dataSubjectRights: z.array(
    z.object({
      right: z.string().describe('GDPR right (e.g., right to access, erasure)'),
      implementation: z
        .string()
        .describe('How this right should be implemented'),
    }),
  ),
  thirdCountryTransfers: z.array(
    z.object({
      destination: z.string().describe('Country or region'),
      transferMechanism: z
        .string()
        .describe(
          'Legal mechanism (e.g., adequacy decision, SCCs, BCRs)',
        ),
      additionalSafeguards: z
        .array(z.string())
        .describe('Additional safeguards needed'),
    }),
  ),
  consultationRequired: z
    .boolean()
    .describe(
      'Whether prior consultation with supervisory authority is required under Art. 36',
    ),
  consultationReasoning: z
    .string()
    .describe('Why consultation is or is not required'),
  overallRiskLevel: z.enum(['high', 'medium', 'low']),
  summary: z
    .string()
    .describe(
      'Executive summary of the DPIA findings (2-3 paragraphs)',
    ),
});

// --- System prompt ---

const GDPR_DPIA_SYSTEM_PROMPT = `You are a GDPR Data Protection Impact Assessment (DPIA) expert. Your task is to generate a comprehensive DPIA based on the organization's profile, per Article 35 of Regulation (EU) 2016/679.

## When is a DPIA Required? (Art. 35(3))
A DPIA is REQUIRED when processing is likely to result in a high risk to the rights and freedoms of natural persons, particularly:
- (a) Systematic and extensive automated profiling with legal/significant effects
- (b) Large-scale processing of special categories (Art. 9) or criminal conviction data (Art. 10)
- (c) Systematic monitoring of publicly accessible areas on a large scale

## EDPB Guidelines on DPIA Triggers (WP 248 rev.01)
A DPIA is required when processing involves TWO OR MORE of:
1. Evaluation/scoring (including profiling and predicting)
2. Automated decision-making with legal or significant effects
3. Systematic monitoring
4. Sensitive data or data of a highly personal nature
5. Data processed on a large scale
6. Datasets that have been matched or combined
7. Data concerning vulnerable data subjects (employees, children, elderly, patients)
8. Innovative use or applying new technology
9. Processing that prevents data subjects from exercising a right or using a service

## DPIA Contents (Art. 35(7))
Your assessment MUST include:
- (a) A systematic description of processing operations and purposes, including legitimate interests
- (b) Assessment of necessity and proportionality
- (c) Assessment of risks to rights and freedoms of data subjects
- (d) Measures to address risks, including safeguards, security measures, and mechanisms ensuring data protection

## Legal Basis Assessment (Art. 6)
For each processing activity, determine the most appropriate legal basis:
- **Consent (Art. 6(1)(a))**: Freely given, specific, informed, unambiguous
- **Contract (Art. 6(1)(b))**: Necessary for performance of a contract
- **Legal obligation (Art. 6(1)(c))**: Required by EU or Member State law
- **Vital interests (Art. 6(1)(d))**: Protecting life of data subject or another person
- **Public interest (Art. 6(1)(e))**: Necessary for public interest task
- **Legitimate interests (Art. 6(1)(f))**: Necessary for legitimate interests, balanced against data subject rights

## Special Category Data (Art. 9)
If processing involves racial/ethnic origin, political opinions, religious beliefs, trade union membership, genetic data, biometric data, health data, sex life, or sexual orientation - identify this explicitly and assess the Art. 9(2) exemption.

## Third Country Transfers (Chapter V)
For any data processed outside the EEA:
- Check adequacy decisions (Art. 45)
- Standard Contractual Clauses (Art. 46(2)(c))
- Binding Corporate Rules (Art. 47)
- Supplementary measures per Schrems II (C-311/18)

## Risk Assessment
Consider risks to data subject rights: discrimination, identity theft, financial loss, damage to reputation, loss of confidentiality, unauthorized re-identification, any significant economic or social disadvantage.

Be thorough and conservative. A good DPIA protects the organization from regulatory action and protects data subjects from harm.`;

// --- Task ---

export const dpiaGeneratorTask = schemaTask({
  id: 'gdpr-dpia-generator',
  queue: queue({ name: 'gdpr-dpia', concurrencyLimit: 3 }),
  schema: dpiaGeneratorPayload,
  retry: {
    maxAttempts: 2,
    factor: 2,
    minTimeoutInMs: 2000,
    maxTimeoutInMs: 15000,
  },
  maxDuration: 1000 * 60 * 10, // 10 minutes - DPIAs are complex
  run: async (payload) => {
    const {
      organizationId,
      organizationName,
      description,
      industry,
      teamSize,
      dataTypes,
      infrastructure,
      vendorNames,
    } = payload;
    await tags.add([`org:${organizationId}`]);

    logger.info('Starting GDPR DPIA generation', {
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

    // Fetch onboarding context for richer DPIA
    const onboarding = await db.onboarding.findUnique({
      where: { organizationId },
      select: { companyDetails: true },
    });

    const companyDetails = onboarding?.companyDetails as Record<
      string,
      any
    > | null;

    // Fetch vendors for third-party transfer assessment
    const vendors = vendorNames?.length
      ? vendorNames
      : await db.vendor
          .findMany({
            where: { organizationId },
            select: {
              name: true,
              category: true,
              dataProcessingCountry: true,
              servicesProvided: true,
            },
            take: 50,
          })
          .then((v) =>
            v.map(
              (vendor) =>
                `${vendor.name} (${vendor.category}${vendor.dataProcessingCountry ? `, data in ${vendor.dataProcessingCountry}` : ''}${vendor.servicesProvided ? `: ${vendor.servicesProvided}` : ''})`,
            ),
          );

    const userPrompt = [
      `Generate a comprehensive GDPR DPIA for the following organization:`,
      ``,
      `Organization: ${organizationName}`,
      description ? `Description: ${description}` : null,
      industry ? `Industry: ${industry}` : null,
      teamSize ? `Team Size: ${teamSize} employees` : null,
      dataTypes?.length
        ? `Data Types Processed: ${dataTypes.join(', ')}`
        : null,
      infrastructure?.length
        ? `Infrastructure: ${infrastructure.join(', ')}`
        : null,
      companyDetails?.industry
        ? `Industry (detailed): ${companyDetails.industry}`
        : null,
      companyDetails?.dataTypes
        ? `Data Categories (detailed): ${JSON.stringify(companyDetails.dataTypes)}`
        : null,
      companyDetails?.authMethod
        ? `Authentication Method: ${companyDetails.authMethod}`
        : null,
      companyDetails?.workArrangement
        ? `Work Arrangement: ${companyDetails.workArrangement}`
        : null,
      companyDetails?.dataLocation
        ? `Data Location: ${companyDetails.dataLocation}`
        : null,
      vendors.length
        ? `Third-Party Vendors:\n${(vendors as string[]).map((v) => `  - ${v}`).join('\n')}`
        : null,
      ``,
      `Generate a full DPIA covering all processing activities, risks, legal bases, technical and organizational measures, data subject rights, and third-country transfers.`,
    ]
      .filter(Boolean)
      .join('\n');

    // RAG: ground the DPIA in real GDPR text (Art. 35 et al.), framework-filtered.
    const grounding = await retrieveComplianceContext(
      'GDPR data protection impact assessment DPIA Article 35 risk to rights and freedoms',
      payload.organizationId,
      { framework: 'gdpr' },
    );

    const routing = await resolveAiRouting(payload.organizationId);

    const { object: dpia } = await generateObject({
      model: frontierStructured(routing), // confidential → enclave kimi (reasoning off); standard → Anthropic
      schema: dpiaResultSchema,
      system: grounding
        ? `${GDPR_DPIA_SYSTEM_PROMPT}\n\nAUTHORITATIVE REGULATION TEXT (ground every requirement and citation in this; cite only what it supports):\n${grounding}`
        : GDPR_DPIA_SYSTEM_PROMPT,
      prompt: userPrompt,
      experimental_telemetry: {
        isEnabled: true,
        functionId: 'gdpr-dpia-generator',
      },
    });

    logger.info('GDPR DPIA generation complete', {
      organizationId,
      dpiaRequired: dpia.dpiaRequired,
      overallRiskLevel: dpia.overallRiskLevel,
      processingActivities: dpia.processingActivities.length,
      risks: dpia.risks.length,
    });

    // Store DPIA on organization
    await db.organization.update({
      where: { id: organizationId },
      data: {
        dpiaSuggestion: {
          ...dpia,
          generatedAt: new Date().toISOString(),
        },
      },
    });

    logger.info('GDPR DPIA saved', { organizationId });

    return {
      success: true,
      organizationId,
      dpiaRequired: dpia.dpiaRequired,
      overallRiskLevel: dpia.overallRiskLevel,
      processingActivitiesCount: dpia.processingActivities.length,
      risksCount: dpia.risks.length,
      summary: dpia.summary,
    };
  },
});
