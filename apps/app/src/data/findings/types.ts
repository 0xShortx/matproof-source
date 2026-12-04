export type FindingSourceId =
  | 'audit'
  | 'vendor'
  | 'policy'
  | 'cloud-test'
  | 'device'
  | 'pentest'
  | 'cloud-posture';

export type FindingSeverity = 'critical' | 'high' | 'medium' | 'low' | 'informational';

export type FindingStatus = 'open' | 'in_progress' | 'resolved' | 'accepted_risk';

export type UnifiedFinding = {
  id: string;
  source: FindingSourceId;
  title: string;
  description?: string;
  severity: FindingSeverity;
  status: FindingStatus;
  entityType: string;
  entityId: string;
  entityLabel: string;
  createdAt: Date;
  ownerName?: string;
  detailHref: string;
};

export const SEVERITY_RANK: Record<FindingSeverity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  informational: 4,
};
