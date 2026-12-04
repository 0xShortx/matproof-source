import { db } from '@matproof/db';
import { aiModel } from '@matproof/ai';
import { resolveAiRouting } from '../../ai/confidential-routing';
import { logger, queue, schemaTask, tags } from '@trigger.dev/sdk';
import { generateObject } from 'ai';
import { z } from 'zod';

// --- Payload schema ---

const productCraClassificationPayload = z.object({
  productId: z.string(),
  organizationId: z.string(),
  name: z.string(),
  description: z.string().optional(),
});

// --- Result schema ---

const craClassificationResult = z.object({
  suggestedClass: z.enum(['default_class', 'class_i', 'class_ii', 'critical']),
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
  securityFeatures: z.array(z.string()),
  complianceGaps: z.array(z.string()),
});

// --- System prompt ---

const CRA_CLASSIFICATION_SYSTEM_PROMPT = `You are a Cyber Resilience Act (EU 2024/2847) classification expert. Your task is to classify digital products into the correct CRA product class based on the regulation.

## CRA Product Classes

### Default Class (default_class)
Products with digital elements that do NOT fall into any higher category. These are the majority of consumer IoT and software products. They can self-assess conformity (Module A).

### Class I - Important Products (class_i) - Annex III
Products posing a higher cybersecurity risk. Examples include:
- Identity management systems and privileged access management
- Standalone and embedded browsers
- Password managers
- Software that searches for, removes, or quarantines malicious software
- Products with digital elements with the function of a VPN
- Network management systems
- Security information and event management (SIEM) systems
- Boot managers
- Public key infrastructure and digital certificate issuance software
- Physical and virtual network interfaces
- Operating systems
- Routers, modems intended for internet connection, and switches
- Microprocessors and microcontrollers with security-related functionalities
- Application-specific integrated circuits (ASICs) and FPGAs with security-related functionalities

Class I products must use harmonised standards or third-party assessment (Module H).

### Class II - Important Products (class_ii) - Annex IV
Products posing the highest cybersecurity risk among "important" products. Examples include:
- Operating systems for servers, desktops, and mobile devices
- Hypervisors and container runtime systems
- Public key infrastructure and digital certificate issuance
- Firewalls, intrusion detection and prevention systems for industrial use
- Tamper-resistant microprocessors and microcontrollers

Class II products require mandatory third-party conformity assessment.

### Critical Products (critical)
Products used for critical infrastructure or highly sensitive applications, such as:
- Smart meter gateways within smart metering systems
- Hardware devices with security boxes
- Other products essential for entity security under NIS2 Directive

Critical products require European cybersecurity certification.

## Your Task
Given the product name and description, determine the most appropriate CRA class. Provide:
1. The suggested class with your confidence level (0-1)
2. Clear reasoning for your classification
3. Key security features the product likely has or should have
4. Compliance gaps to address based on the classification`;

// --- Task ---

export const productCraClassificationTask = schemaTask({
  id: 'product-cra-classification',
  queue: queue({ name: 'product-classification', concurrencyLimit: 5 }),
  schema: productCraClassificationPayload,
  retry: {
    maxAttempts: 2,
    factor: 2,
    minTimeoutInMs: 1000,
    maxTimeoutInMs: 10000,
  },
  maxDuration: 1000 * 60 * 5, // 5 minutes
  run: async (payload) => {
    const { productId, organizationId, name, description } = payload;
    await tags.add([`org:${organizationId}`]);

    logger.info('Starting CRA classification', {
      productId,
      organizationId,
      name,
    });

    const userPrompt = [
      `Product Name: ${name}`,
      description ? `Product Description: ${description}` : null,
      '',
      'Please classify this product under the EU Cyber Resilience Act (2024/2847).',
    ]
      .filter(Boolean)
      .join('\n');

    // Confidential AI Mode: route this org's data to the attested enclave
    // rather than OpenAI/Anthropic. It is opt-in per call-site, so it has to
    // be resolved here or the module's promise silently does not hold.
    const routing = await resolveAiRouting(organizationId);

    const { object: classification } = await generateObject({
      model: aiModel('balanced', routing),
      schema: craClassificationResult,
      system: CRA_CLASSIFICATION_SYSTEM_PROMPT,
      prompt: userPrompt,
    });

    logger.info('CRA classification complete', {
      productId,
      suggestedClass: classification.suggestedClass,
      confidence: classification.confidence,
    });

    // Store the AI suggestion as JSON on the product
    await db.product.update({
      where: { id: productId },
      data: {
        craSuggestion: {
          suggestedClass: classification.suggestedClass,
          confidence: classification.confidence,
          reasoning: classification.reasoning,
          securityFeatures: classification.securityFeatures,
          complianceGaps: classification.complianceGaps,
          classifiedAt: new Date().toISOString(),
        },
      },
    });

    logger.info('CRA suggestion saved to product', { productId });

    return classification;
  },
});
