import { db } from '@db/server';
import type { UnifiedFinding } from '../types';

export async function getPolicyFindings(orgId: string): Promise<UnifiedFinding[]> {
  const policies = await db.policy.findMany({
    where: {
      organizationId: orgId,
      isArchived: false,
      deletedAt: null,
      status: { in: ['draft', 'needs_review'] },
    },
    select: {
      id: true,
      name: true,
      status: true,
      reviewDate: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });

  return policies.map((p) => ({
    id: `policy:${p.id}`,
    source: 'policy',
    title:
      p.status === 'draft'
        ? `Policy in draft: ${p.name}`
        : `Policy needs review: ${p.name}`,
    severity: p.status === 'needs_review' ? 'high' : 'medium',
    status: p.status === 'draft' ? 'open' : 'in_progress',
    entityType: 'Policy',
    entityId: p.id,
    entityLabel: p.name,
    createdAt: p.createdAt,
    detailHref: `/policies/${p.id}`,
  }));
}
