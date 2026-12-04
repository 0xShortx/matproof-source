/**
 * AI BOM (Bill of Materials) generator — JSON-LD format.
 *
 * Loosely modelled on CycloneDX SBOM with AI-specific extensions: the
 * `aiSystem.models[]` array carries foundation-model provenance, the
 * `riskClassification` carries the Art. 6 / Annex III determination, and
 * `datasets` / `dependencies` are inherited from the Annex IV §2 detailed
 * description blob when present.
 *
 * The @context URL is intentionally a matproof.com URL so customers can
 * dereference it later if we publish a JSON-LD vocabulary. Today it's just
 * a stable identifier; no resolution is performed.
 *
 * This is a pure function — no DB access, no LLM call. Callers fetch the
 * inputs (AiSystem row + AnnexIvDocument row) and pass them in.
 */

import type {
  DetailedDescription,
  GeneralDescription,
} from './section-types';

export const AI_BOM_CONTEXT = 'https://matproof.com/ai-bom/v1';

export interface AiBomInput {
  aiSystem: {
    id: string;
    name: string;
    version: string | null;
    description: string | null;
    purpose: string | null;
    provider: string | null;
    providerType: string | null;
    riskCategory: string | null;
    annexIiiCategory: string | null;
    conformityStatus: string | null;
    isGpaiModel: boolean;
    gpaiHasSystemicRisk: boolean;
    gpaiEstimatedFlops: string | null;
    gpaiModelCardUrl: string | null;
    gpaiTrainingDataSummary: string | null;
    gpaiCopyrightPolicy: boolean;
    humanOversightType: string | null;
    deployedAt: Date | null;
    lastAssessedAt: Date | null;
    updatedAt: Date;
  };
  annexIv: {
    version: number;
    generalDescription: GeneralDescription | null;
    detailedDescription: DetailedDescription | null;
    gitRepoUrl: string | null;
    gitCommitSha: string | null;
  } | null;
}

export interface AiBom {
  '@context': typeof AI_BOM_CONTEXT;
  '@type': 'AiSystemBom';
  generatedAt: string;
  bomVersion: string;
  aiSystem: {
    '@id': string;
    name: string;
    version: string | null;
    purpose: string | null;
    description: string | null;
    riskClassification: string | null;
    annexIiiCategory: string | null;
    conformityStatus: string | null;
    humanOversight: string | null;
    deployedAt: string | null;
    lastAssessedAt: string | null;
    lastUpdated: string;
  };
  provider: {
    name: string | null;
    type: string | null;
    address: string | null;
  };
  models: Array<{
    name: string;
    isGpai: boolean;
    hasSystemicRisk: boolean;
    estimatedFlops: string | null;
    modelCardUrl: string | null;
    trainingDataSummary: string | null;
    copyrightPolicyDocumented: boolean;
  }>;
  datasets: Array<{ name?: string; source?: string; license?: string }>;
  dependencies: Array<{ name: string; version?: string; purpose?: string }>;
  sourceCode: {
    repositoryUrl: string | null;
    commitSha: string | null;
  };
  annexIvVersion: number | null;
}

const BOM_SCHEMA_VERSION = '1.0';

export function generateAiBom(input: AiBomInput): AiBom {
  const { aiSystem, annexIv } = input;

  // Provider info comes from AiSystem first, then Annex IV §1 fallback.
  const generalDescription = annexIv?.generalDescription ?? null;
  const detailedDescription = annexIv?.detailedDescription ?? null;

  // Foundation-model card: we treat the AiSystem itself as the model when
  // there's no Annex IV §2 entry, since matproof's AiSystem already carries
  // GPAI metadata. Future: when Annex IV §2 enumerates multiple component
  // models, emit each as a separate row.
  const models: AiBom['models'] = [
    {
      name: aiSystem.name,
      isGpai: aiSystem.isGpaiModel,
      hasSystemicRisk: aiSystem.gpaiHasSystemicRisk,
      estimatedFlops: aiSystem.gpaiEstimatedFlops,
      modelCardUrl: aiSystem.gpaiModelCardUrl,
      trainingDataSummary: aiSystem.gpaiTrainingDataSummary,
      copyrightPolicyDocumented: aiSystem.gpaiCopyrightPolicy,
    },
  ];

  return {
    '@context': AI_BOM_CONTEXT,
    '@type': 'AiSystemBom',
    generatedAt: new Date().toISOString(),
    bomVersion: BOM_SCHEMA_VERSION,
    aiSystem: {
      '@id': aiSystem.id,
      name: aiSystem.name,
      version: aiSystem.version,
      purpose: aiSystem.purpose,
      description: aiSystem.description,
      riskClassification: aiSystem.riskCategory,
      annexIiiCategory: aiSystem.annexIiiCategory,
      conformityStatus: aiSystem.conformityStatus,
      humanOversight: aiSystem.humanOversightType,
      deployedAt: aiSystem.deployedAt?.toISOString() ?? null,
      lastAssessedAt: aiSystem.lastAssessedAt?.toISOString() ?? null,
      lastUpdated: aiSystem.updatedAt.toISOString(),
    },
    provider: {
      name: aiSystem.provider ?? generalDescription?.providerName ?? null,
      type: aiSystem.providerType,
      address: generalDescription?.providerAddress ?? null,
    },
    models,
    datasets: [], // Wire from Annex IV §2 once dataset sheets get structured fields
    dependencies: Array.isArray(detailedDescription?.thirdPartyTools)
      ? detailedDescription.thirdPartyTools.map((t) => ({
          name: t.name,
          version: t.version,
          purpose: t.purpose,
        }))
      : [],
    sourceCode: {
      repositoryUrl: annexIv?.gitRepoUrl ?? null,
      commitSha: annexIv?.gitCommitSha ?? null,
    },
    annexIvVersion: annexIv?.version ?? null,
  };
}
