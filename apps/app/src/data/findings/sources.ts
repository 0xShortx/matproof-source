import { db } from '@db/server';
import type { FindingSourceId } from './types';

export type EnabledSource = {
  id: FindingSourceId;
};

/**
 * Returns the finding sources available for an organization. Sources are
 * gated by org capability — pentest sub, paired devices, etc. — so the UI
 * never advertises a filter for a source the user has no data for.
 *
 * Adding a new source: add the id to FindingSourceId union, add an entry
 * here, add an adapter file. No other changes required.
 */
export async function getEnabledFindingSources(orgId: string): Promise<EnabledSource[]> {
  const [deviceCount, integrationCount, pentestEvidenceCount, cloudPostureCount] =
    await Promise.all([
      db.device.count({ where: { organizationId: orgId } }),
      db.integrationConnection.count({
        where: { organizationId: orgId, status: 'active' },
      }),
      db.pentestControlEvidence.count({
        where: { testRun: { organizationId: orgId } },
      }),
      db.cloudPostureFinding.count({ where: { organizationId: orgId } }),
    ]);

  const sources: EnabledSource[] = [
    { id: 'audit' },
    { id: 'vendor' },
    { id: 'policy' },
  ];

  if (integrationCount > 0) sources.push({ id: 'cloud-test' });
  if (deviceCount > 0) sources.push({ id: 'device' });
  if (pentestEvidenceCount > 0) sources.push({ id: 'pentest' });
  if (cloudPostureCount > 0) sources.push({ id: 'cloud-posture' });

  return sources;
}
