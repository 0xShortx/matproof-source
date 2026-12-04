import { db } from '@db/server';
import type { FindingSeverity, FindingStatus, UnifiedFinding } from '../types';

const SEVERITY_MAP: Record<string, FindingSeverity> = {
  info: 'informational',
  low: 'low',
  medium: 'medium',
  high: 'high',
  critical: 'critical',
};

const STATUS_MAP: Record<string, FindingStatus> = {
  open: 'open',
  resolved: 'resolved',
  ignored: 'accepted_risk',
};

export async function getCloudTestFindings(orgId: string): Promise<UnifiedFinding[]> {
  const findings = await db.integrationPlatformFinding.findMany({
    where: { connection: { organizationId: orgId } },
    include: {
      connection: { include: { provider: { select: { name: true, slug: true } } } },
    },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });

  return findings.map((f) => ({
    id: `cloud-test:${f.id}`,
    source: 'cloud-test',
    title: f.title,
    description: f.description ?? f.remediation ?? undefined,
    severity: SEVERITY_MAP[f.severity] ?? 'medium',
    status: STATUS_MAP[f.status] ?? 'open',
    entityType: f.resourceType,
    entityId: f.resourceId,
    entityLabel: `${f.connection.provider.name} • ${f.resourceType}`,
    createdAt: f.createdAt,
    detailHref: `/integrations`,
  }));
}
