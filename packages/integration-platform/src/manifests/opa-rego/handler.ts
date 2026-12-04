import type { IntegrationFinding, IntegrationHandler } from '../../types';
import type { ConftestFailure, ConftestFileResult, ConftestPayload } from './types';

const MAX_TITLE_LEN = 200;

function isConftestPayload(payload: unknown): payload is ConftestPayload {
  return Array.isArray(payload) && payload.every((item) => {
    if (typeof item !== 'object' || item === null) return false;
    const file = item as Record<string, unknown>;
    return typeof file.filename === 'string' && typeof file.namespace === 'string';
  });
}

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function failureToFinding(
  file: ConftestFileResult,
  failure: ConftestFailure,
  index: number,
): IntegrationFinding {
  const meta = failure.metadata ?? {};
  const controlId = typeof meta.control_id === 'string' ? meta.control_id : undefined;
  const framework = typeof meta.framework === 'string' ? meta.framework : undefined;
  const severity = meta.severity ?? 'medium';
  const remediation = typeof meta.remediation === 'string' ? meta.remediation : undefined;

  // Stable resourceId so re-running the same CI job dedupes naturally in the
  // existing IntegrationPlatformFinding index. namespace+filename+index is
  // deterministic per-failure within one Conftest run.
  const resourceId = `${file.filename}#${file.namespace}:${index}`;

  return {
    resourceType: `iac:${file.filename.split('.').pop() ?? 'unknown'}`,
    resourceId,
    title: truncate(failure.msg, MAX_TITLE_LEN),
    description: failure.msg,
    severity,
    remediation,
    rawPayload: {
      filename: file.filename,
      namespace: file.namespace,
      control_id: controlId,
      framework,
      metadata: meta,
      raw_msg: failure.msg,
    },
  };
}

export const opaRegoHandler: IntegrationHandler = {
  async handleWebhook(payload: unknown): Promise<IntegrationFinding[]> {
    if (!isConftestPayload(payload)) return [];

    const findings: IntegrationFinding[] = [];
    for (const file of payload) {
      const failures = file.failures ?? [];
      failures.forEach((failure, idx) => {
        findings.push(failureToFinding(file, failure, idx));
      });
    }
    return findings;
  },
};
