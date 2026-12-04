/**
 * Schemas + pure mappers for the engine's webhook payload. Kept separate from
 * the service so the mapping logic is unit-testable without Nest/DB wiring.
 */

import { z } from 'zod';

export const SEVERITIES = [
  'critical',
  'high',
  'medium',
  'low',
  'informational',
] as const;

export const frameworkMappingSchema = z.object({
  name: z.string(),
  control: z.string(),
});

export const normalizedFindingSchema = z.object({
  externalId: z.string(),
  checkId: z.string(),
  title: z.string(),
  description: z.string().nullable().optional(),
  severity: z.enum(SEVERITIES),
  resourceType: z.string(),
  resourceId: z.string(),
  region: z.string().nullable().optional(),
  remediation: z.string().nullable().optional(),
  frameworks: z.array(frameworkMappingSchema).default([]),
  evidence: z.record(z.string(), z.unknown()).default({}),
});

export const scanResultPayloadSchema = z.object({
  scanId: z.string(),
  providerScanId: z.string(),
  webhookToken: z.string(),
  status: z.enum(['success', 'failed']),
  prowlerVersion: z.string().nullable().optional(),
  error: z.string().nullable().optional(),
  findings: z.array(normalizedFindingSchema).default([]),
  counts: z.record(z.string(), z.number()).default({}),
});

export type NormalizedFinding = z.infer<typeof normalizedFindingSchema>;
export type ScanResultPayload = z.infer<typeof scanResultPayloadSchema>;

/** Prisma create-input shape for a CloudPostureFinding (no scanId/orgId). */
export interface CloudPostureFindingInput {
  externalId: string;
  checkId: string;
  title: string;
  description: string | null;
  severity: string;
  resourceType: string;
  resourceId: string;
  region: string | null;
  remediation: string | null;
  frameworks: { name: string; control: string }[];
  evidence: Record<string, unknown>;
}

// Bounds to keep per-finding rows from bloating the DB — Prowler emits 30–100+
// framework mappings and a large raw OCSF item per finding.
const MAX_FRAMEWORKS = 40;
const MAX_EVIDENCE_BYTES = 8192;

/** Dedupe framework mappings by name:control and cap the count. */
function boundFrameworks(
  frameworks: { name: string; control: string }[] | undefined,
): { name: string; control: string }[] {
  if (!frameworks?.length) return [];
  const seen = new Set<string>();
  const out: { name: string; control: string }[] = [];
  for (const m of frameworks) {
    const key = `${m.name}:${m.control}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(m);
    if (out.length >= MAX_FRAMEWORKS) break;
  }
  return out;
}

/** Keep raw evidence for audit, but truncate pathologically large blobs. */
function boundEvidence(evidence: Record<string, unknown>): Record<string, unknown> {
  try {
    if (JSON.stringify(evidence).length <= MAX_EVIDENCE_BYTES) return evidence;
  } catch {
    return { _unserializable: true };
  }
  return {
    _truncated: true,
    checkId: evidence.check_id ?? evidence.checkId,
    status_code: evidence.status_code,
  };
}

/** Map a normalized engine finding to a CloudPostureFinding create input. */
export function mapFindingToCreateInput(
  f: NormalizedFinding,
): CloudPostureFindingInput {
  return {
    externalId: f.externalId,
    checkId: f.checkId,
    title: f.title.slice(0, 500),
    description: f.description ?? null,
    severity: f.severity,
    resourceType: f.resourceType,
    resourceId: f.resourceId,
    region: f.region ?? null,
    remediation: f.remediation ?? null,
    frameworks: boundFrameworks(f.frameworks),
    evidence: boundEvidence(f.evidence ?? {}),
  };
}

/** Severity tallies from a finding list (defensive against engine count drift). */
export function tallySeverities(findings: NormalizedFinding[]): {
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
} {
  const t = { criticalCount: 0, highCount: 0, mediumCount: 0, lowCount: 0 };
  for (const f of findings) {
    if (f.severity === 'critical') t.criticalCount++;
    else if (f.severity === 'high') t.highCount++;
    else if (f.severity === 'medium') t.mediumCount++;
    else if (f.severity === 'low') t.lowCount++;
  }
  return t;
}
