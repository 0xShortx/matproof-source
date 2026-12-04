/**
 * Pre-built risk profiles for known foundation models.
 * Used to auto-populate known risks and metadata when registering AI systems.
 *
 * Source: Public model cards, safety reports, and regulatory disclosures.
 * Last updated: 2026-09-08
 *
 * ON `hasSystemicRisk: null` — no provider publishes training compute for a
 * current frontier model, so the Art. 51(2) 10^25 FLOP presumption cannot be
 * evaluated from public information. Epoch AI estimates 30+ models are above
 * the threshold, but an estimate by a third party is not a basis on which to
 * tell a customer their Art. 55 obligations are settled. Null means "a human
 * must determine this", and the UI surfaces it.
 *
 * A model absent from this list gets no profile — matchFoundationModel() returns
 * null rather than guessing from the family name. Keep current: an unlisted model
 * means no GPAI detection and no auto-created risks for systems built on it.
 */

export interface FoundationModelProfile {
  /** Canonical model name */
  name: string;
  /** Model provider/company */
  provider: string;
  /** Provider type for EU AI Act classification */
  providerType: 'third_party' | 'open_source' | 'modified_third_party';
  /** Model family (for matching) */
  family: string;
  /** Known model capabilities */
  capabilities: string[];
  /** Known risk areas based on public safety reports */
  knownRisks: FoundationModelRisk[];
  /** Transparency information */
  transparency: {
    modelCardAvailable: boolean;
    trainingDataDisclosed: boolean;
    safetyReportAvailable: boolean;
    apiAccessOnly: boolean;
  };
  /** GPAI classification under EU AI Act */
  gpaiClassification: {
    /**
     * Whether the model is a general-purpose AI model (Art. 3(63)). This is a
     * factual classification we can make from the model's own description.
     */
    isGpai: boolean;
    /**
     * Art. 51(2) presumes systemic risk above 10^25 FLOP of training compute.
     *
     * NULL where the provider has not published training compute — which is
     * the case for every current frontier model. Asserting `false` would tell
     * a customer Art. 55 does not apply on the strength of a number nobody has
     * disclosed; asserting `true` would invent a regulatory conclusion. Null
     * routes it to human determination, which is the honest outcome.
     */
    hasSystemicRisk: boolean | null;
    /** Only ever a figure the provider actually published. Never inferred. */
    estimatedFlops: string | null;
  };
}

export interface FoundationModelRisk {
  title: string;
  description: string;
  category: 'technology' | 'operations' | 'regulatory' | 'people' | 'governance';
  likelihood: 'very_unlikely' | 'unlikely' | 'possible' | 'likely' | 'very_likely';
  impact: 'insignificant' | 'minor' | 'moderate' | 'major' | 'severe';
}

/** Shared by every US-hosted provider — GDPR Chapter V transfer exposure. */
const US_JURISDICTION_RISK: FoundationModelRisk = {
  title: 'US Data Jurisdiction Risk',
  description:
    'Data processed via the provider API may transit or be stored in US infrastructure, creating GDPR Chapter V data transfer risks.',
  category: 'regulatory',
  likelihood: 'likely',
  impact: 'major',
};

/** Mistral AI is established in France. Chapter V exposure differs from US providers. */
const MISTRAL_EU_JURISDICTION_NOTE: FoundationModelRisk = {
  title: 'EU-Based Data Processing (Positive)',
  description:
    'Mistral AI is headquartered in France (EU), reducing data jurisdiction risks compared to US-based providers. However, standard API data processing terms should still be reviewed.',
  category: 'regulatory',
  likelihood: 'unlikely',
  impact: 'minor',
};

/** Open-weight models the customer runs themselves. */
const SELF_HOSTING_RISK: FoundationModelRisk = {
  title: 'Self-Hosting Security Responsibility',
  description:
    'Open-source deployment means the deployer bears full responsibility for security, access controls, and content filtering.',
  category: 'technology',
  likelihood: 'possible',
  impact: 'major',
};

const COMMON_LLM_RISKS: FoundationModelRisk[] = [
  {
    title: 'Hallucination and Factual Inaccuracy',
    description:
      'The model may generate plausible-sounding but factually incorrect information, leading to incorrect decisions or compliance violations if outputs are not verified by human oversight.',
    category: 'technology',
    likelihood: 'likely',
    impact: 'major',
  },
  {
    title: 'Training Data Bias',
    description:
      'The model may reflect biases present in training data, leading to discriminatory outputs that could violate fundamental rights obligations under EU AI Act Art. 9.',
    category: 'people',
    likelihood: 'possible',
    impact: 'major',
  },
  {
    title: 'Prompt Injection and Adversarial Attacks',
    description:
      'The model may be manipulated through crafted inputs (prompt injection, jailbreaks) to bypass safety controls, producing harmful or unauthorized outputs. Relevant to Art. 15 cybersecurity requirements.',
    category: 'technology',
    likelihood: 'possible',
    impact: 'major',
  },
  {
    title: 'Data Privacy and Confidentiality Leakage',
    description:
      'Input data may be retained by the provider or inadvertently included in model responses to other users. Risk of personal data exposure under GDPR Art. 5(1)(f).',
    category: 'regulatory',
    likelihood: 'possible',
    impact: 'severe',
  },
  {
    title: 'Vendor Lock-in and Service Disruption',
    description:
      'Dependency on a single AI provider creates operational risk if the service is discontinued, pricing changes, or terms of service are modified. Affects operational resilience per DORA if used in financial services.',
    category: 'operations',
    likelihood: 'possible',
    impact: 'moderate',
  },
];

export const FOUNDATION_MODELS: FoundationModelProfile[] = [
  // ---- OpenAI ----
  {
    name: 'GPT-4o',
    provider: 'OpenAI',
    providerType: 'third_party',
    family: 'gpt',
    capabilities: ['text-generation', 'code-generation', 'vision', 'function-calling', 'reasoning'],
    knownRisks: [
      ...COMMON_LLM_RISKS,
      {
        title: 'US Data Jurisdiction Risk',
        description:
          'Data processed via OpenAI API may transit or be stored in US infrastructure, creating GDPR Chapter V data transfer risks and potential conflict with EU data sovereignty requirements.',
        category: 'regulatory',
        likelihood: 'likely',
        impact: 'major',
      },
    ],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: true,
      apiAccessOnly: true,
    },
    gpaiClassification: {
      isGpai: true,
      // OpenAI has not published training compute for GPT-4o. The earlier
      // `true / '>10^25'` was an inference, which the header rule forbids.
      hasSystemicRisk: null,
      estimatedFlops: null,
    },
  },
  {
    name: 'GPT-4o mini',
    provider: 'OpenAI',
    providerType: 'third_party',
    family: 'gpt',
    capabilities: ['text-generation', 'code-generation', 'vision', 'function-calling'],
    knownRisks: [
      ...COMMON_LLM_RISKS,
      {
        title: 'US Data Jurisdiction Risk',
        description:
          'Data processed via OpenAI API may transit or be stored in US infrastructure, creating GDPR Chapter V data transfer risks.',
        category: 'regulatory',
        likelihood: 'likely',
        impact: 'major',
      },
    ],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: true,
      apiAccessOnly: true,
    },
    gpaiClassification: {
      isGpai: true,
      // No published training compute, so the Art. 51(2) presumption cannot be
      // evaluated. Asserting `false` would tell a customer Art. 55 does not
      // apply on the strength of a number nobody has disclosed.
      hasSystemicRisk: null,
      estimatedFlops: null,
    },
  },
  // ---- Current frontier models (added 2026-07-22) ----
  //
  // These were absent, so every system built on one fell through to "no
  // profile" — and before the nullable fix, to a confident "not a GPAI model".
  //
  // `isGpai: true` is a factual classification from each model's own
  // description. `hasSystemicRisk: null` because NO provider publishes training
  // compute for a current frontier model: Epoch AI estimates 30+ models exceed
  // 10^25 FLOP, but a third-party estimate is not a basis on which to tell a
  // customer their Art. 55 position is settled either way.
  //
  // Capabilities and risks are deliberately minimal — the shared COMMON_LLM_RISKS
  // plus the jurisdiction risk that follows from the provider's location. Inventing
  // model-specific safety findings would be fabrication.
  {
    name: 'GPT-5.5',
    provider: 'OpenAI',
    providerType: 'third_party',
    family: 'gpt',
    capabilities: ['text-generation', 'code-generation', 'vision', 'function-calling', 'reasoning'],
    knownRisks: [...COMMON_LLM_RISKS, US_JURISDICTION_RISK],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: true,
      apiAccessOnly: true,
    },
    gpaiClassification: { isGpai: true, hasSystemicRisk: null, estimatedFlops: null },
  },
  {
    name: 'Gemini 3',
    provider: 'Google',
    providerType: 'third_party',
    family: 'gemini',
    capabilities: ['text-generation', 'code-generation', 'vision', 'function-calling', 'reasoning'],
    knownRisks: [...COMMON_LLM_RISKS, US_JURISDICTION_RISK],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: true,
      apiAccessOnly: true,
    },
    gpaiClassification: { isGpai: true, hasSystemicRisk: null, estimatedFlops: null },
  },
  {
    name: 'Llama 4',
    provider: 'Meta',
    providerType: 'open_source',
    family: 'llama',
    capabilities: ['text-generation', 'code-generation', 'vision', 'function-calling'],
    knownRisks: [...COMMON_LLM_RISKS],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: true,
      // Open weights: can be self-hosted, so not API-only.
      apiAccessOnly: false,
    },
    gpaiClassification: { isGpai: true, hasSystemicRisk: null, estimatedFlops: null },
  },
  // ---- Anthropic ----
  // Frontier tiers carry the Art. 51(2) systemic-risk presumption (>10^25 FLOPs).
  // No provider publishes exact training FLOPs, so estimatedFlops states the
  // presumption threshold rather than a measured figure.
  {
    name: 'Claude Opus 4.8',
    provider: 'Anthropic',
    providerType: 'third_party',
    family: 'claude',
    capabilities: ['text-generation', 'code-generation', 'vision', 'function-calling', 'reasoning', 'agentic'],
    knownRisks: [
      ...COMMON_LLM_RISKS,
      {
        title: 'Agentic Autonomy Risk',
        description:
          'Advanced agentic capabilities may lead to autonomous actions beyond intended scope if human oversight controls are insufficient. Relevant to Art. 14 human oversight requirements.',
        category: 'technology',
        likelihood: 'possible',
        impact: 'major',
      },
    ],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: true,
      apiAccessOnly: true,
    },
    gpaiClassification: {
      isGpai: true,
      // Anthropic has not published training compute for this model. The
      // earlier `true / '>10^25'` was an inference, which the header rule forbids.
      hasSystemicRisk: null,
      estimatedFlops: null,
    },
  },
  {
    name: 'Claude Opus 4.7',
    provider: 'Anthropic',
    providerType: 'third_party',
    family: 'claude',
    capabilities: ['text-generation', 'code-generation', 'vision', 'function-calling', 'reasoning', 'agentic'],
    knownRisks: [
      ...COMMON_LLM_RISKS,
      {
        title: 'Agentic Autonomy Risk',
        description:
          'Advanced agentic capabilities may lead to autonomous actions beyond intended scope if human oversight controls are insufficient. Relevant to Art. 14 human oversight requirements.',
        category: 'technology',
        likelihood: 'possible',
        impact: 'major',
      },
    ],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: true,
      apiAccessOnly: true,
    },
    gpaiClassification: {
      isGpai: true,
      // Anthropic has not published training compute for this model. The
      // earlier `true / '>10^25'` was an inference, which the header rule forbids.
      hasSystemicRisk: null,
      estimatedFlops: null,
    },
  },
  {
    name: 'Claude Sonnet 5',
    provider: 'Anthropic',
    providerType: 'third_party',
    family: 'claude',
    capabilities: ['text-generation', 'code-generation', 'vision', 'function-calling', 'reasoning', 'agentic'],
    knownRisks: [
      ...COMMON_LLM_RISKS,
      {
        title: 'Agentic Autonomy Risk',
        description:
          'Advanced agentic capabilities may lead to autonomous actions beyond intended scope if human oversight controls are insufficient. Relevant to Art. 14 human oversight requirements.',
        category: 'technology',
        likelihood: 'possible',
        impact: 'major',
      },
    ],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: true,
      apiAccessOnly: true,
    },
    gpaiClassification: {
      isGpai: true,
      // Anthropic has not published training compute for this model. The
      // earlier `true / '>10^25'` was an inference, which the header rule forbids.
      hasSystemicRisk: null,
      estimatedFlops: null,
    },
  },
  {
    name: 'Claude Haiku 4.5',
    provider: 'Anthropic',
    providerType: 'third_party',
    family: 'claude',
    capabilities: ['text-generation', 'code-generation', 'vision', 'function-calling'],
    knownRisks: COMMON_LLM_RISKS,
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: true,
      apiAccessOnly: true,
    },
    gpaiClassification: {
      isGpai: true,
      // No published training compute, so the Art. 51(2) presumption cannot be
      // evaluated. Asserting `false` would tell a customer Art. 55 does not
      // apply on the strength of a number nobody has disclosed.
      hasSystemicRisk: null,
      estimatedFlops: null,
    },
  },
  {
    name: 'Claude Opus 4',
    provider: 'Anthropic',
    providerType: 'third_party',
    family: 'claude',
    capabilities: ['text-generation', 'code-generation', 'vision', 'function-calling', 'reasoning', 'agentic'],
    knownRisks: [
      ...COMMON_LLM_RISKS,
      {
        title: 'Agentic Autonomy Risk',
        description:
          'Advanced agentic capabilities may lead to autonomous actions beyond intended scope if human oversight controls are insufficient. Relevant to Art. 14 human oversight requirements.',
        category: 'technology',
        likelihood: 'possible',
        impact: 'major',
      },
    ],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: true,
      apiAccessOnly: true,
    },
    gpaiClassification: {
      isGpai: true,
      // Anthropic has not published training compute for this model. The
      // earlier `true / '>10^25'` was an inference, which the header rule forbids.
      hasSystemicRisk: null,
      estimatedFlops: null,
    },
  },
  {
    name: 'Claude Sonnet 4',
    provider: 'Anthropic',
    providerType: 'third_party',
    family: 'claude',
    capabilities: ['text-generation', 'code-generation', 'vision', 'function-calling'],
    knownRisks: COMMON_LLM_RISKS,
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: true,
      apiAccessOnly: true,
    },
    gpaiClassification: {
      isGpai: true,
      // No published training compute, so the Art. 51(2) presumption cannot be
      // evaluated. Asserting `false` would tell a customer Art. 55 does not
      // apply on the strength of a number nobody has disclosed.
      hasSystemicRisk: null,
      estimatedFlops: null,
    },
  },
  // ---- Meta ----
  {
    name: 'Llama 3.1 405B',
    provider: 'Meta',
    providerType: 'open_source',
    family: 'llama',
    capabilities: ['text-generation', 'code-generation', 'function-calling'],
    knownRisks: [
      ...COMMON_LLM_RISKS,
      {
        title: 'Self-Hosting Security Responsibility',
        description:
          'As an open-source model, the deployer bears full responsibility for security, access controls, and content filtering. No provider-side safety guardrails apply.',
        category: 'technology',
        likelihood: 'possible',
        impact: 'major',
      },
      {
        title: 'Model Fine-tuning Risk',
        description:
          'Open weights allow fine-tuning that may remove safety training, creating risk of harmful or biased outputs. The modified model remains the deployer\'s responsibility under EU AI Act.',
        category: 'governance',
        likelihood: 'possible',
        impact: 'severe',
      },
    ],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: true,
      safetyReportAvailable: true,
      apiAccessOnly: false,
    },
    gpaiClassification: {
      isGpai: true,
      hasSystemicRisk: true,
      estimatedFlops: '>10^25',
    },
  },
  {
    name: 'Llama 3.1 70B',
    provider: 'Meta',
    providerType: 'open_source',
    family: 'llama',
    capabilities: ['text-generation', 'code-generation', 'function-calling'],
    knownRisks: [
      ...COMMON_LLM_RISKS,
      {
        title: 'Self-Hosting Security Responsibility',
        description:
          'Open-source deployment means the deployer bears full responsibility for security, access controls, and content filtering.',
        category: 'technology',
        likelihood: 'possible',
        impact: 'major',
      },
    ],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: true,
      safetyReportAvailable: true,
      apiAccessOnly: false,
    },
    gpaiClassification: {
      isGpai: true,
      // No published training compute, so the Art. 51(2) presumption cannot be
      // evaluated. Asserting `false` would tell a customer Art. 55 does not
      // apply on the strength of a number nobody has disclosed.
      hasSystemicRisk: null,
      estimatedFlops: null,
    },
  },
  // ---- Google ----
  {
    name: 'Gemini 2.5 Pro',
    provider: 'Google DeepMind',
    providerType: 'third_party',
    family: 'gemini',
    capabilities: ['text-generation', 'code-generation', 'vision', 'function-calling', 'reasoning', 'multimodal'],
    knownRisks: [
      ...COMMON_LLM_RISKS,
      {
        title: 'US Data Jurisdiction Risk',
        description:
          'Data processed via Google Cloud may transit US infrastructure, creating GDPR Chapter V data transfer risks. Google offers EU data residency options but they must be explicitly configured.',
        category: 'regulatory',
        likelihood: 'possible',
        impact: 'major',
      },
    ],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: true,
      apiAccessOnly: true,
    },
    gpaiClassification: {
      isGpai: true,
      // Google has not published training compute for this model. The
      // earlier `true / '>10^25'` was an inference, which the header rule forbids.
      hasSystemicRisk: null,
      estimatedFlops: null,
    },
  },
  // ---- Mistral ----
  // No Mistral model has published training compute, so hasSystemicRisk stays
  // null on every entry (header rule). Names are the display names discovery
  // writes; matchFoundationModel() picks the longest matching name.
  {
    name: 'Mistral Large',
    provider: 'Mistral AI',
    providerType: 'third_party',
    family: 'mistral',
    capabilities: ['text-generation', 'code-generation', 'function-calling', 'reasoning'],
    knownRisks: [...COMMON_LLM_RISKS, MISTRAL_EU_JURISDICTION_NOTE],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: true,
      apiAccessOnly: false,
    },
    gpaiClassification: {
      // The earlier `true / '>10^25'` here was an inference, not a published figure.
      isGpai: true,
      hasSystemicRisk: null,
      estimatedFlops: null,
    },
  },
  {
    name: 'Mistral Large 3',
    provider: 'Mistral AI',
    providerType: 'open_source',
    family: 'mistral',
    capabilities: ['text-generation', 'code-generation', 'vision', 'function-calling', 'reasoning'],
    knownRisks: [...COMMON_LLM_RISKS, MISTRAL_EU_JURISDICTION_NOTE, SELF_HOSTING_RISK],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: false,
      apiAccessOnly: false,
    },
    gpaiClassification: {
      isGpai: true,
      hasSystemicRisk: null,
      estimatedFlops: null,
    },
  },
  {
    name: 'Mistral Medium 3.5',
    provider: 'Mistral AI',
    // Weights published under Mistral's "Modified MIT" licence (docs.mistral.ai
    // models overview, 2026-09), so this is open-weight, not API-only.
    providerType: 'open_source',
    family: 'mistral',
    capabilities: ['text-generation', 'code-generation', 'vision', 'function-calling', 'reasoning'],
    knownRisks: [...COMMON_LLM_RISKS, MISTRAL_EU_JURISDICTION_NOTE, SELF_HOSTING_RISK],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: false,
      apiAccessOnly: false,
    },
    gpaiClassification: {
      isGpai: true,
      hasSystemicRisk: null,
      estimatedFlops: null,
    },
  },
  {
    name: 'Mistral Small 4',
    provider: 'Mistral AI',
    providerType: 'open_source',
    family: 'mistral',
    capabilities: ['text-generation', 'code-generation', 'vision', 'function-calling', 'reasoning'],
    knownRisks: [...COMMON_LLM_RISKS, MISTRAL_EU_JURISDICTION_NOTE, SELF_HOSTING_RISK],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: false,
      apiAccessOnly: false,
    },
    gpaiClassification: {
      isGpai: true,
      hasSystemicRisk: null,
      estimatedFlops: null,
    },
  },
  {
    name: 'Ministral 3',
    provider: 'Mistral AI',
    providerType: 'open_source',
    family: 'mistral',
    capabilities: ['text-generation', 'vision', 'function-calling'],
    knownRisks: [...COMMON_LLM_RISKS, MISTRAL_EU_JURISDICTION_NOTE, SELF_HOSTING_RISK],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: false,
      apiAccessOnly: false,
    },
    gpaiClassification: {
      isGpai: true,
      hasSystemicRisk: null,
      estimatedFlops: null,
    },
  },
  {
    name: 'Codestral',
    provider: 'Mistral AI',
    providerType: 'third_party',
    family: 'mistral',
    capabilities: ['code-generation'],
    knownRisks: [...COMMON_LLM_RISKS, MISTRAL_EU_JURISDICTION_NOTE],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: false,
      apiAccessOnly: true,
    },
    gpaiClassification: {
      isGpai: true,
      hasSystemicRisk: null,
      estimatedFlops: null,
    },
  },
  {
    name: 'Mistral OCR',
    provider: 'Mistral AI',
    providerType: 'third_party',
    family: 'mistral',
    capabilities: ['document-understanding', 'vision'],
    knownRisks: [
      MISTRAL_EU_JURISDICTION_NOTE,
      {
        title: 'Data Privacy and Confidentiality Leakage',
        description:
          'Documents sent for OCR may contain personal or confidential data. Retention and processing terms of the provider apply. Risk of personal data exposure under GDPR Art. 5(1)(f).',
        category: 'regulatory',
        likelihood: 'possible',
        impact: 'severe',
      },
      {
        title: 'Extraction Errors in Regulated Documents',
        description:
          'OCR output can drop or alter figures and clauses. Downstream use in KYC, reporting or contract review needs human verification of extracted values.',
        category: 'technology',
        likelihood: 'possible',
        impact: 'major',
      },
    ],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: false,
      apiAccessOnly: true,
    },
    gpaiClassification: {
      // Single-task document model, not a general-purpose AI model (Art. 3(63)).
      isGpai: false,
      hasSystemicRisk: null,
      estimatedFlops: null,
    },
  },
  {
    name: 'Mistral 7B',
    provider: 'Mistral AI',
    providerType: 'open_source',
    family: 'mistral',
    capabilities: ['text-generation', 'code-generation'],
    knownRisks: [...COMMON_LLM_RISKS, SELF_HOSTING_RISK],
    transparency: {
      modelCardAvailable: true,
      trainingDataDisclosed: false,
      safetyReportAvailable: false,
      apiAccessOnly: false,
    },
    gpaiClassification: {
      isGpai: true,
      hasSystemicRisk: null,
      estimatedFlops: null,
    },
  },
];

/**
 * Match a user-provided provider/model name to a known foundation model profile.
 * Uses fuzzy matching on model name and provider.
 */
export function matchFoundationModel(
  provider?: string | null,
  name?: string | null,
): FoundationModelProfile | null {
  if (!provider && !name) return null;

  const search = `${provider ?? ''} ${name ?? ''}`.toLowerCase();

  // Longest name first: model names are prefixes of one another ("Claude Opus 4"
  // is a prefix of "Claude Opus 4.8"), so a shorter entry would otherwise win on
  // substring match and hand back the wrong model's gpaiClassification purely
  // because of array order.
  const byNameLengthDesc = [...FOUNDATION_MODELS].sort(
    (a, b) => b.name.length - a.name.length,
  );

  for (const model of byNameLengthDesc) {
    const modelLower = model.name.toLowerCase();
    const providerLower = model.provider.toLowerCase();
    if (search.includes(modelLower) || search.includes(providerLower)) {
      // Try to match specific model
      if (search.includes(modelLower)) return model;
    }
  }

  // No family-level fallback on purpose. A family match ("claude", "gpt") used to
  // resolve to one hard-coded sibling, so an unlisted model silently inherited that
  // sibling's gpaiClassification — its systemic-risk flag and FLOPs estimate were
  // written to the customer's record as if they had been determined for the model
  // they actually registered. Returning null instead means "we have no profile for
  // this", which callers must not read as "not a GPAI model".
  return null;
}
