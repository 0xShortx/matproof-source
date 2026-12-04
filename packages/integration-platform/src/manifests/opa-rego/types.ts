/**
 * Conftest JSON output shape.
 *
 * Matches the output of `conftest test --output=json <file>`.
 * See: https://www.conftest.dev/output/#json
 *
 * Each top-level element is one evaluated input file. `failures` /
 * `warnings` / `successes` carry per-rule results inside that file.
 */

export interface ConftestFailureMetadata {
  /**
   * Compliance control identifier the failing rule maps to.
   * Convention: `<framework-slug>:<control-slug>` (e.g. `iso27001:a-8-24`,
   * `nis2:art-21-crypto`, `dora:art-9-ict-risk`). Matproof does not enforce
   * a controlled vocabulary in v0 — the value is stored verbatim in
   * `IntegrationPlatformFinding.rawPayload` so admins can join it to
   * Controls later.
   */
  control_id?: string;

  /** Framework slug (`nis2`, `iso27001`, `dora`, ...). */
  framework?: string;

  /** Severity hint. Falls back to `medium` when omitted. */
  severity?: 'low' | 'medium' | 'high' | 'critical';

  /** Optional remediation instructions surfaced to the user. */
  remediation?: string;

  /** Free-form extras — preserved untouched in the finding's rawPayload. */
  [key: string]: unknown;
}

export interface ConftestFailure {
  msg: string;
  metadata?: ConftestFailureMetadata;
}

export interface ConftestFileResult {
  filename: string;
  namespace: string;
  successes?: number;
  failures?: ConftestFailure[];
  warnings?: ConftestFailure[];
}

export type ConftestPayload = ConftestFileResult[];
