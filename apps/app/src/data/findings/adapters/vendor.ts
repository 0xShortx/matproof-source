import { db } from '@db/server';
import type { FindingSeverity, UnifiedFinding } from '../types';

const SEVERITY_FOR_CRIT: Record<string, FindingSeverity> = {
  critical: 'critical',
  important: 'high',
  standard: 'medium',
};

export async function getVendorFindings(orgId: string): Promise<UnifiedFinding[]> {
  const vendors = await db.vendor.findMany({
    where: {
      organizationId: orgId,
      status: { in: ['not_assessed', 'in_progress'] },
    },
    select: {
      id: true,
      name: true,
      status: true,
      criticality: true,
      description: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });

  return vendors.map((v) => ({
    id: `vendor:${v.id}`,
    source: 'vendor',
    title:
      v.status === 'not_assessed'
        ? `Vendor risk assessment missing: ${v.name}`
        : `Vendor risk assessment in progress: ${v.name}`,
    description: v.description || undefined,
    severity: SEVERITY_FOR_CRIT[v.criticality] ?? 'medium',
    status: v.status === 'not_assessed' ? 'open' : 'in_progress',
    entityType: 'Vendor',
    entityId: v.id,
    entityLabel: v.name,
    createdAt: v.createdAt,
    detailHref: `/vendors/${v.id}`,
  }));
}
