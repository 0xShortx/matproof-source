import type { CloudPostureScan } from './hooks/use-cloud-posture';

export function statusLabel(status: CloudPostureScan['status']): string {
  switch (status) {
    case 'pending':
      return 'Pending';
    case 'running':
      return 'Running';
    case 'success':
      return 'Completed';
    case 'failed':
      return 'Failed';
    default:
      return status;
  }
}

export function statusVariant(
  status: CloudPostureScan['status'],
): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (status) {
    case 'success':
      return 'default';
    case 'failed':
      return 'destructive';
    case 'running':
    case 'pending':
      return 'secondary';
    default:
      return 'outline';
  }
}

export function isScanInProgress(status: CloudPostureScan['status']): boolean {
  return status === 'pending' || status === 'running';
}

export function formatScanDate(value: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}

const SEVERITY_ORDER = ['critical', 'high', 'medium', 'low'] as const;

export function severityBadges(scan: CloudPostureScan): {
  severity: (typeof SEVERITY_ORDER)[number];
  count: number;
}[] {
  const counts: Record<string, number> = {
    critical: scan.criticalCount,
    high: scan.highCount,
    medium: scan.mediumCount,
    low: scan.lowCount,
  };
  return SEVERITY_ORDER.filter((s) => counts[s] > 0).map((severity) => ({
    severity,
    count: counts[severity],
  }));
}

export function severityVariant(
  severity: string,
): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (severity) {
    case 'critical':
    case 'high':
      return 'destructive';
    case 'medium':
      return 'secondary';
    default:
      return 'outline';
  }
}
