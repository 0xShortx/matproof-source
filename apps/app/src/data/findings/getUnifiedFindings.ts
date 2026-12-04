import { getAuditFindings } from './adapters/audit';
import { getCloudPostureFindings } from './adapters/cloud-posture';
import { getCloudTestFindings } from './adapters/cloud-test';
import { getDeviceFindings } from './adapters/device';
import { getPentestFindings } from './adapters/pentest';
import { getPolicyFindings } from './adapters/policy';
import { getVendorFindings } from './adapters/vendor';
import { getEnabledFindingSources } from './sources';
import { SEVERITY_RANK, type FindingSourceId, type UnifiedFinding } from './types';

const ADAPTERS: Record<FindingSourceId, (orgId: string) => Promise<UnifiedFinding[]>> = {
  audit: getAuditFindings,
  vendor: getVendorFindings,
  policy: getPolicyFindings,
  'cloud-test': getCloudTestFindings,
  device: getDeviceFindings,
  pentest: getPentestFindings,
  'cloud-posture': getCloudPostureFindings,
};

export async function getUnifiedFindings(orgId: string): Promise<{
  findings: UnifiedFinding[];
  enabledSources: FindingSourceId[];
}> {
  const enabled = await getEnabledFindingSources(orgId);
  const enabledIds = enabled.map((s) => s.id);

  // One slow/broken source must not break the page. Each adapter is
  // settled independently; failures are logged and dropped.
  const results = await Promise.allSettled(
    enabledIds.map((id) => ADAPTERS[id](orgId)),
  );

  const findings = results.flatMap((r, i) => {
    if (r.status === 'fulfilled') return r.value;
    console.error(`[findings] adapter ${enabledIds[i]} failed:`, r.reason);
    return [];
  });

  findings.sort((a, b) => {
    const sev = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    if (sev !== 0) return sev;
    return b.createdAt.getTime() - a.createdAt.getTime();
  });

  return { findings, enabledSources: enabledIds };
}
