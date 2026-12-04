import { db } from '@db/server';
import type { FindingSeverity, UnifiedFinding } from '../types';

type DeviceCheck = {
  field: string;
  label: string;
  severity: FindingSeverity;
};

const CHECKS: DeviceCheck[] = [
  { field: 'diskEncryptionEnabled', label: 'Disk encryption disabled', severity: 'high' },
  { field: 'antivirusEnabled', label: 'Antivirus disabled', severity: 'high' },
  { field: 'passwordPolicySet', label: 'Password policy missing', severity: 'medium' },
  { field: 'screenLockEnabled', label: 'Screen lock disabled', severity: 'medium' },
  { field: 'firewallEnabled', label: 'Firewall disabled', severity: 'high' },
  { field: 'osPatchFresh', label: 'OS patches out of date', severity: 'high' },
  { field: 'avSignatureFresh', label: 'AV signatures stale', severity: 'medium' },
  { field: 'backupRecent', label: 'No recent backup', severity: 'medium' },
  { field: 'mdmEnrolled', label: 'Not MDM-enrolled', severity: 'medium' },
  { field: 'idleLockVerified', label: 'Idle lock not verified', severity: 'low' },
];

export async function getDeviceFindings(orgId: string): Promise<UnifiedFinding[]> {
  const devices = await db.device.findMany({
    where: { organizationId: orgId },
    take: 500,
  });

  if (devices.length === 0) return [];

  const memberIds = Array.from(new Set(devices.map((d) => d.memberId)));
  const members = await db.member.findMany({
    where: { id: { in: memberIds } },
    select: { id: true, user: { select: { name: true, email: true } } },
  });
  const memberById = new Map(members.map((m) => [m.id, m]));

  const findings: UnifiedFinding[] = [];

  for (const d of devices) {
    const m = memberById.get(d.memberId);
    const ownerName = m?.user?.name ?? m?.user?.email ?? undefined;
    const baseLink = `/people/all`;
    const record = d as unknown as Record<string, unknown>;

    for (const check of CHECKS) {
      if (record[check.field] === false) {
        findings.push({
          id: `device:${d.id}:${check.field}`,
          source: 'device',
          title: `${check.label}: ${d.name}`,
          severity: check.severity,
          status: 'open',
          entityType: 'Device',
          entityId: d.id,
          entityLabel: `${d.name} (${d.hostname})`,
          createdAt: d.lastCheckIn ?? d.installedAt,
          ownerName,
          detailHref: baseLink,
        });
      }
    }

    if (d.vulnerableAppsCount && d.vulnerableAppsCount > 0) {
      findings.push({
        id: `device:${d.id}:cves`,
        source: 'device',
        title: `${d.vulnerableAppsCount} vulnerable application${d.vulnerableAppsCount === 1 ? '' : 's'}: ${d.name}`,
        severity: d.vulnerableAppsCount >= 5 ? 'critical' : 'high',
        status: 'open',
        entityType: 'Device',
        entityId: d.id,
        entityLabel: `${d.name} (${d.hostname})`,
        createdAt: d.lastCheckIn ?? d.installedAt,
        ownerName,
        detailHref: baseLink,
      });
    }
  }

  return findings;
}
