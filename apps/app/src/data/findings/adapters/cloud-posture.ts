import { db } from '@db/server';
import type { FindingSeverity, FindingStatus, UnifiedFinding } from '../types';

const SEVERITY_MAP: Record<string, FindingSeverity> = {
  critical: 'critical',
  high: 'high',
  medium: 'medium',
  low: 'low',
  informational: 'informational',
};

const STATUS_MAP: Record<string, FindingStatus> = {
  open: 'open',
  acknowledged: 'in_progress',
  resolved: 'resolved',
  false_positive: 'accepted_risk',
};

/**
 * Surfaces Cloud Security Posture (Prowler) findings in the unified Findings
 * view. Reads CloudPostureFinding rows directly (the engine webhook persists
 * them); the entity label shows the check id so an auditor can trace it.
 */
export async function getCloudPostureFindings(orgId: string): Promise<UnifiedFinding[]> {
  const findings = await db.cloudPostureFinding.findMany({
    where: { organizationId: orgId },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });

  return findings.map((f) => ({
    id: `cloud-posture:${f.id}`,
    source: 'cloud-posture',
    title: f.title,
    description: f.remediation ?? f.description ?? undefined,
    severity: SEVERITY_MAP[f.severity] ?? 'medium',
    status: STATUS_MAP[f.status] ?? 'open',
    entityType: f.resourceType,
    entityId: f.resourceId,
    entityLabel: `Cloud • ${f.checkId}`,
    createdAt: f.createdAt,
    detailHref: `/security/cloud-posture/${f.scanId}`,
  }));
}
