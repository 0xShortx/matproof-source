/**
 * Connector interface for auto-populating Annex IV sections from external
 * model registries (HuggingFace, MLflow, SageMaker, Vertex AI) and source
 * repositories (GitHub).
 *
 * Each connector implements `fetchModelMetadata(entityId)` and returns a
 * patch — partial section blobs that the service merges into the
 * AnnexIvDocument. Connectors do NOT write to the database directly; the
 * service is the single writer so all merges flow through the same
 * status-machine + version-bump logic.
 */

import type {
  ChangesMade,
  DetailedDescription,
  GeneralDescription,
  PerformanceLimitations,
  StandardsApplied,
} from '../section-types';

export type AnnexIvConnectorSource =
  | 'huggingface'
  | 'mlflow'
  | 'sagemaker'
  | 'vertex_ai'
  | 'github';

/**
 * Patch shape returned by a connector — section blobs to merge into the
 * AnnexIvDocument. Only sections the connector has a sensible signal for
 * appear; downstream merge logic respects user edits (we never overwrite
 * non-empty fields unless `force: true`).
 */
export interface ConnectorPatch {
  generalDescription?: Partial<GeneralDescription>;
  detailedDescription?: Partial<DetailedDescription>;
  performanceLimitations?: Partial<PerformanceLimitations>;
  changesMade?: Partial<ChangesMade>;
  standardsApplied?: Partial<StandardsApplied>;
}

export interface ConnectorResult {
  /** Where this metadata came from */
  source: AnnexIvConnectorSource;
  /** The entity ID we fetched (e.g., HuggingFace model slug, MLflow run ID) */
  entityId: string;
  /** ISO timestamp of the fetch */
  fetchedAt: string;
  /** Section blobs to merge */
  patch: ConnectorPatch;
  /**
   * Optional top-level field updates on AnnexIvDocument (not section JSON).
   * Today used by the GitHub connector to set gitRepoUrl + gitCommitSha
   * directly. Same non-destructive merge semantics as `patch`.
   */
  rootFields?: {
    gitRepoUrl?: string;
    gitCommitSha?: string;
  };
  /**
   * Raw provider response for debugging / audit. Stored on the document
   * alongside the merge so we can re-derive patches if our mapping changes.
   */
  raw: unknown;
}

export interface AnnexIvConnector {
  readonly source: AnnexIvConnectorSource;
  /**
   * Fetch model metadata. `config` is connector-specific and validated by
   * the implementation; HuggingFace public models ignore it, MLflow
   * requires `{ serverUrl, bearerToken? }`, future connectors will define
   * their own.
   */
  fetchModelMetadata(entityId: string, config?: unknown): Promise<ConnectorResult>;
}
