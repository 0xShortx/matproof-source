import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import type {
  AnnexIvConnector,
  ConnectorPatch,
  ConnectorResult,
} from './types';

export interface MlflowConfig {
  /**
   * MLflow tracking server URL, e.g. "https://mlflow.example.com" or
   * "https://adb-123.4.azuredatabricks.net". Required — there's no public
   * default like HuggingFace.
   */
  serverUrl: string;
  /**
   * Bearer token. Databricks-hosted MLflow uses a PAT here; OSS MLflow
   * usually doesn't need auth or uses basic auth (not supported in this
   * iteration).
   */
  bearerToken?: string;
}

/**
 * MLflow Model Registry connector.
 *
 * Pulls registered-model + model-version + (optionally) the source run's
 * metrics from the MLflow REST API and maps them into Annex IV sections.
 *
 * Entity ID format: "model-name/version" e.g. "fraud-detector/3".
 * Stage suffixes ("model-name@Production") are not supported in this pass —
 * resolve to a numeric version before calling.
 *
 * Spec: https://mlflow.org/docs/latest/rest-api.html
 */
@Injectable()
export class MlflowConnector implements AnnexIvConnector {
  readonly source = 'mlflow' as const;
  private readonly logger = new Logger(MlflowConnector.name);

  async fetchModelMetadata(
    entityId: string,
    config?: MlflowConfig,
  ): Promise<ConnectorResult> {
    if (!config?.serverUrl) {
      throw new BadRequestException(
        'MLflow connector requires { serverUrl } in the sync request body.',
      );
    }

    const parsed = this.parseEntityId(entityId);
    const serverUrl = config.serverUrl.replace(/\/$/, '');
    const headers: Record<string, string> = {
      accept: 'application/json',
    };
    if (config.bearerToken) {
      headers.authorization = `Bearer ${config.bearerToken}`;
    }

    // Fetch the registered model + model version in parallel; runs are
    // fetched only if the model version exposes a run_id.
    const [registeredModel, modelVersion] = await Promise.all([
      this.fetchJson(
        `${serverUrl}/api/2.0/mlflow/registered-models/get?name=${encodeURIComponent(parsed.name)}`,
        headers,
        'registered-model',
      ),
      this.fetchJson(
        `${serverUrl}/api/2.0/mlflow/model-versions/get?name=${encodeURIComponent(parsed.name)}&version=${encodeURIComponent(parsed.version)}`,
        headers,
        'model-version',
      ),
    ]);

    const runId =
      (modelVersion as Record<string, any>)?.model_version?.run_id ?? null;
    let run: Record<string, any> | null = null;
    if (runId) {
      run = await this.fetchJson(
        `${serverUrl}/api/2.0/mlflow/runs/get?run_id=${encodeURIComponent(runId)}`,
        headers,
        'run',
      ).catch((err) => {
        // Don't fail the whole sync if the run is gone — log and continue.
        this.logger.warn(`MLflow run ${runId} fetch failed: ${err?.message ?? err}`);
        return null;
      });
    }

    const raw = { registeredModel, modelVersion, run };
    const patch = this.mapToAnnexIvPatch(raw, entityId);

    this.logger.log(
      `Fetched MLflow ${entityId}: ${Object.keys(patch).length} sections patched (run=${runId ?? 'none'})`,
    );

    return {
      source: 'mlflow',
      entityId,
      fetchedAt: new Date().toISOString(),
      patch,
      raw,
    };
  }

  /** Exposed for testing. */
  mapToAnnexIvPatch(raw: Record<string, any>, _entityId: string): ConnectorPatch {
    const patch: ConnectorPatch = {};

    const registered = raw.registeredModel?.registered_model ?? null;
    const version = raw.modelVersion?.model_version ?? null;
    const run = raw.run?.run ?? null;

    // §1 — general description
    if (registered?.description) {
      patch.generalDescription = {
        intendedPurpose: this.truncate(registered.description),
      };
    }

    // §2 — detailed description: architecture from run params + tags,
    // source artifact from the model version.
    const archParts: string[] = [];
    const params = run?.data?.params ?? [];
    if (Array.isArray(params) && params.length > 0) {
      const paramSummary = params
        .slice(0, 20)
        .map((p: any) => `${p.key}=${p.value}`)
        .join(', ');
      archParts.push(`hyperparameters: ${paramSummary}`);
    }
    if (version?.source) {
      archParts.push(`artifact: ${version.source}`);
    }
    if (archParts.length > 0) {
      patch.detailedDescription = {
        systemArchitecture: archParts.join(' | '),
      };
    }

    // Map run tags that look like framework/library refs into thirdPartyTools.
    if (Array.isArray(run?.data?.tags)) {
      const tools: Array<{ name: string; version?: string; purpose?: string }> = [];
      for (const t of run.data.tags) {
        // Conventional MLflow tags: mlflow.source.type, mlflow.user, etc.
        // We surface "framework"-like keys as third-party tools.
        const key = t.key as string;
        if (
          /^(mlflow\.framework|mlflow\.runName|model\.framework|framework)$/i.test(
            key,
          )
        ) {
          tools.push({ name: String(t.value), purpose: 'training' });
        }
      }
      if (tools.length > 0) {
        patch.detailedDescription = {
          ...(patch.detailedDescription ?? {}),
          thirdPartyTools: tools,
        };
      }
    }

    // §4 — performance metrics from the run
    const metrics = run?.data?.metrics ?? [];
    if (Array.isArray(metrics) && metrics.length > 0) {
      patch.performanceLimitations = {
        performanceMetrics: metrics.slice(0, 50).map((m: any) => ({
          name: String(m.key),
          value: String(m.value),
          rationale: m.step !== undefined ? `step: ${m.step}` : undefined,
        })),
      };
    }

    // §6 — changes through lifecycle: model version + current stage are
    // the closest signal MLflow exposes for "this thing got promoted".
    if (version) {
      const stage = version.current_stage ? `stage=${version.current_stage}` : null;
      const ts = version.last_updated_timestamp
        ? new Date(Number(version.last_updated_timestamp)).toISOString()
        : new Date().toISOString();
      patch.changesMade = {
        changeLog: [
          {
            date: ts,
            version: String(version.version),
            description:
              version.description ??
              `MLflow model version ${version.version}${stage ? ` (${stage})` : ''}`,
            approvedBy: version.user_id ?? undefined,
          },
        ],
      };
    }

    return patch;
  }

  private parseEntityId(entityId: string): { name: string; version: string } {
    if (!entityId || /\s/.test(entityId)) {
      throw new BadRequestException(`Invalid MLflow entity ID: "${entityId}"`);
    }
    // Stage suffix not supported in this iteration.
    if (entityId.includes('@')) {
      throw new BadRequestException(
        `MLflow stage suffixes (e.g. "model@Production") not supported. Resolve to a numeric version: "${entityId}".`,
      );
    }
    const idx = entityId.lastIndexOf('/');
    if (idx === -1) {
      throw new BadRequestException(
        `MLflow entity ID must include a version: "${entityId}" (expected "model-name/version")`,
      );
    }
    const name = entityId.slice(0, idx);
    const version = entityId.slice(idx + 1);
    if (!name || !version || !/^\d+$/.test(version)) {
      throw new BadRequestException(
        `MLflow entity ID must be "model-name/version" with numeric version: "${entityId}"`,
      );
    }
    return { name, version };
  }

  private async fetchJson(
    url: string,
    headers: Record<string, string>,
    resourceLabel: string,
  ): Promise<Record<string, any>> {
    const res = await fetch(url, { headers });
    if (!res.ok) {
      if (res.status === 404) {
        throw new BadRequestException(`MLflow ${resourceLabel} not found`);
      }
      if (res.status === 401 || res.status === 403) {
        throw new BadRequestException(
          `MLflow ${resourceLabel} authentication failed (${res.status}). Provide a valid bearerToken.`,
        );
      }
      throw new BadRequestException(
        `MLflow API ${resourceLabel} returned ${res.status}: ${await res.text().catch(() => '')}`,
      );
    }
    return (await res.json()) as Record<string, any>;
  }

  private truncate(s: string, max = 2000): string {
    if (typeof s !== 'string') return '';
    return s.length > max ? s.slice(0, max) + '...' : s;
  }
}
