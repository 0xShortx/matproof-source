import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import type {
  AnnexIvConnector,
  ConnectorPatch,
  ConnectorResult,
} from './types';

/**
 * HuggingFace Hub API connector.
 *
 * Fetches model metadata from `GET /api/models/{model_id}` and maps it
 * into Annex IV sections. Public models work without auth; private
 * models require `HUGGINGFACE_API_TOKEN` in env (sent as bearer).
 *
 * Model-card mapping (best-effort — HF cardData is structured but the
 * `intended_use` / `limitations` fields are free-form markdown):
 *
 *   library_name + tags + pipeline_tag   →  detailedDescription.systemArchitecture
 *   tags                                 →  detailedDescription.thirdPartyTools (frameworks)
 *   cardData.intended_use                →  generalDescription.intendedPurpose (suggested)
 *   cardData.limitations / bias          →  performanceLimitations.knownLimitations
 *   cardData.language                    →  performanceLimitations.geographicLimitations
 *   cardData.model-index[].metrics       →  performanceLimitations.performanceMetrics
 *   license                              →  standardsApplied.commonSpecifications
 *
 * Spec ref: https://huggingface.co/docs/hub/api
 */
@Injectable()
export class HuggingFaceConnector implements AnnexIvConnector {
  readonly source = 'huggingface' as const;
  private readonly logger = new Logger(HuggingFaceConnector.name);

  private static readonly BASE_URL = 'https://huggingface.co';

  async fetchModelMetadata(entityId: string): Promise<ConnectorResult> {
    // Entity ID validation. HF model IDs are "namespace/model" or just
    // "model" — slashes allowed but no whitespace or scheme.
    if (!entityId || /\s/.test(entityId) || entityId.includes('://')) {
      throw new BadRequestException(
        `Invalid HuggingFace model ID: "${entityId}"`,
      );
    }

    const url = `${HuggingFaceConnector.BASE_URL}/api/models/${encodeURIComponent(entityId).replace(/%2F/g, '/')}`;
    const headers: Record<string, string> = {
      accept: 'application/json',
    };
    if (process.env.HUGGINGFACE_API_TOKEN) {
      headers.authorization = `Bearer ${process.env.HUGGINGFACE_API_TOKEN}`;
    }

    const res = await fetch(url, { headers });
    if (!res.ok) {
      if (res.status === 404) {
        throw new BadRequestException(
          `HuggingFace model "${entityId}" not found`,
        );
      }
      if (res.status === 401 || res.status === 403) {
        throw new BadRequestException(
          `HuggingFace model "${entityId}" requires authentication. Set HUGGINGFACE_API_TOKEN.`,
        );
      }
      throw new BadRequestException(
        `HuggingFace API returned ${res.status}: ${await res.text().catch(() => '')}`,
      );
    }

    const raw = (await res.json()) as Record<string, any>;
    const patch = this.mapToAnnexIvPatch(raw, entityId);

    this.logger.log(
      `Fetched HF model ${entityId}: ${Object.keys(patch).length} sections patched`,
    );

    return {
      source: 'huggingface',
      entityId,
      fetchedAt: new Date().toISOString(),
      patch,
      raw,
    };
  }

  /**
   * Exposed for testing — pure function over the HF API shape.
   */
  mapToAnnexIvPatch(raw: Record<string, any>, entityId: string): ConnectorPatch {
    const patch: ConnectorPatch = {};

    const tags = Array.isArray(raw.tags) ? (raw.tags as string[]) : [];
    const pipelineTag = typeof raw.pipeline_tag === 'string' ? raw.pipeline_tag : null;
    const libraryName =
      typeof raw.library_name === 'string' ? raw.library_name : null;
    const cardData = (raw.cardData ?? {}) as Record<string, any>;
    const license =
      typeof raw.license === 'string'
        ? raw.license
        : typeof cardData.license === 'string'
          ? cardData.license
          : null;

    // §2 — detailed description
    const archParts: string[] = [];
    if (pipelineTag) archParts.push(`pipeline: ${pipelineTag}`);
    if (libraryName) archParts.push(`library: ${libraryName}`);
    const archTags = tags.filter(
      (t) =>
        !t.includes(':') &&
        !['en', 'de', 'fr', 'es', 'it', 'nl'].includes(t) &&
        t.length < 40,
    );
    if (archTags.length > 0) archParts.push(`tags: ${archTags.join(', ')}`);
    if (archParts.length > 0) {
      patch.detailedDescription = {
        ...(patch.detailedDescription ?? {}),
        systemArchitecture: archParts.join(' | '),
      };
    }

    // Third-party tools: identify well-known framework tags
    const knownFrameworks: Record<string, string> = {
      pytorch: 'PyTorch',
      tensorflow: 'TensorFlow',
      jax: 'JAX',
      transformers: 'Hugging Face Transformers',
      diffusers: 'Hugging Face Diffusers',
      onnx: 'ONNX',
      safetensors: 'safetensors',
    };
    const detectedFrameworks: Array<{ name: string; purpose?: string }> = [];
    for (const tag of tags) {
      const fw = knownFrameworks[tag.toLowerCase()];
      if (fw) detectedFrameworks.push({ name: fw, purpose: 'training/inference' });
    }
    if (detectedFrameworks.length > 0) {
      patch.detailedDescription = {
        ...(patch.detailedDescription ?? {}),
        thirdPartyTools: detectedFrameworks,
      };
    }

    // §1 — general description (intended purpose from card)
    const intendedPurpose = this.extractText(cardData, [
      'intended_use',
      'intendedUse',
      'use_cases',
    ]);
    if (intendedPurpose) {
      patch.generalDescription = {
        ...(patch.generalDescription ?? {}),
        intendedPurpose,
      };
    }

    // §4 — performance + limitations
    const limitationsText = this.extractText(cardData, [
      'limitations',
      'limitations_and_bias',
      'bias',
    ]);
    if (limitationsText) {
      patch.performanceLimitations = {
        ...(patch.performanceLimitations ?? {}),
        knownLimitations: [limitationsText],
      };
    }

    const languages = Array.isArray(cardData.language)
      ? (cardData.language as string[])
      : typeof cardData.language === 'string'
        ? [cardData.language]
        : [];
    if (languages.length > 0) {
      patch.performanceLimitations = {
        ...(patch.performanceLimitations ?? {}),
        geographicLimitations: languages.map((l) => `language: ${l}`),
      };
    }

    // Performance metrics from model-index
    if (Array.isArray(cardData['model-index'])) {
      const metrics: Array<{ name: string; value: string; rationale?: string }> = [];
      for (const entry of cardData['model-index']) {
        const results = Array.isArray(entry?.results) ? entry.results : [];
        for (const r of results) {
          const task = r?.task?.type ?? r?.task?.name;
          const dataset = r?.dataset?.name ?? r?.dataset?.type;
          const ms = Array.isArray(r?.metrics) ? r.metrics : [];
          for (const m of ms) {
            if (m?.type && m?.value !== undefined) {
              metrics.push({
                name: `${m.type}${task ? ` (${task})` : ''}`,
                value: String(m.value),
                rationale: dataset ? `dataset: ${dataset}` : undefined,
              });
            }
          }
        }
      }
      if (metrics.length > 0) {
        patch.performanceLimitations = {
          ...(patch.performanceLimitations ?? {}),
          performanceMetrics: metrics,
        };
      }
    }

    // §7 — license as a "common specification"
    if (license) {
      patch.standardsApplied = {
        ...(patch.standardsApplied ?? {}),
        commonSpecifications: [`License: ${license}`],
      };
    }

    return patch;
  }

  private extractText(
    obj: Record<string, any>,
    candidateKeys: string[],
  ): string | null {
    for (const key of candidateKeys) {
      const v = obj[key];
      if (typeof v === 'string' && v.trim()) {
        return v.length > 2000 ? v.slice(0, 2000) + '...' : v;
      }
    }
    return null;
  }
}
