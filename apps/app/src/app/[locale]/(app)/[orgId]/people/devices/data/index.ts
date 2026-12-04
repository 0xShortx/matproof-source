'use server';

import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { headers } from 'next/headers';
import type { Host, VulnerableApp, VulnerableAppCve } from '../types';

const CRITICAL_CVSS_THRESHOLD = 7.0;

const CHECK_LABELS: Record<string, string> = {
  disk_encryption: 'Disk Encryption',
  antivirus: 'Antivirus',
  password_policy: 'Password Policy',
  screen_lock: 'Screen Lock',
  firewall: 'Firewall',
  os_patch_freshness: 'OS Patch Freshness',
  av_signature_freshness: 'Antivirus Definitions',
  backup: 'Backup',
};

/**
 * Returns the org's enrolled devices in the legacy Fleet `Host` shape so
 * the existing EmployeeDevicesList table renders without changes. Source
 * data is the new `Device` model populated by the cross-platform
 * device-agent (packages/device-agent).
 *
 * Each agent check is surfaced as a `policy` entry with pass/fail so the
 * existing per-device drilldown still shows useful information.
 */
export const getEmployeeDevices: () => Promise<Host[] | null> = async () => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  const organizationId = session?.session.activeOrganizationId;
  if (!organizationId) {
    return null;
  }

  const devices = await db.device.findMany({
    where: { organizationId },
    include: {
      member: {
        include: { user: { select: { name: true } } },
      },
      installedApps: {
        where: { cpe: { not: null } },
        select: { name: true, version: true, path: true, cpe: true },
      },
    },
    orderBy: { lastCheckIn: 'desc' },
  });

  // Bulk-load CVE cache entries for every CPE we'll need to render.
  const allCpes = Array.from(
    new Set(
      devices.flatMap((d) =>
        d.installedApps.map((a) => a.cpe).filter((c): c is string => !!c),
      ),
    ),
  );

  const cacheEntries =
    allCpes.length > 0
      ? await db.cveCacheEntry.findMany({
          where: { cpe: { in: allCpes } },
          select: { cpe: true, vulns: true },
        })
      : [];

  const cveByCpe = new Map<string, VulnerableAppCve[]>();
  for (const entry of cacheEntries) {
    const vulns = entry.vulns as unknown as VulnerableAppCve[];
    cveByCpe.set(
      entry.cpe,
      vulns.filter((v) => v.cvssScore >= CRITICAL_CVSS_THRESHOLD),
    );
  }

  return devices.map((d, index) => {
    const vulnerableApps: VulnerableApp[] = [];
    for (const app of d.installedApps) {
      if (!app.cpe) continue;
      const criticalCves = cveByCpe.get(app.cpe) ?? [];
      if (criticalCves.length === 0) continue;
      vulnerableApps.push({
        name: app.name,
        version: app.version,
        path: app.path ?? null,
        cves: criticalCves,
      });
    }
    const policies = [
      { key: 'disk_encryption', passed: d.diskEncryptionEnabled },
      { key: 'antivirus', passed: d.antivirusEnabled },
      { key: 'password_policy', passed: d.passwordPolicySet },
      { key: 'screen_lock', passed: d.screenLockEnabled },
      // Tier 1 checks — nullable in the schema; if the agent hasn't
      // reported them yet we omit the policy entry (rather than show a
      // bogus "fail").
      ...(d.firewallEnabled !== null
        ? [{ key: 'firewall', passed: d.firewallEnabled }]
        : []),
      ...(d.osPatchFresh !== null
        ? [{ key: 'os_patch_freshness', passed: d.osPatchFresh }]
        : []),
      ...(d.avSignatureFresh !== null
        ? [{ key: 'av_signature_freshness', passed: d.avSignatureFresh }]
        : []),
      ...(d.backupRecent !== null
        ? [{ key: 'backup', passed: d.backupRecent }]
        : []),
    ].map((p, idx) => ({
      id: idx + 1,
      name: CHECK_LABELS[p.key] ?? p.key,
      response: p.passed ? 'pass' : 'fail',
    }));

    return {
      // Bridge the Device → Host shape. Most fields are unused by the table;
      // we fill the ones the columns + drilldown actually read.
      member_id: d.memberId,
      user_name: d.member?.user?.name ?? null,
      created_at: d.installedAt.toISOString(),
      updated_at: d.updatedAt.toISOString(),
      software: [],
      software_updated_at: d.lastCheckIn?.toISOString() ?? d.updatedAt.toISOString(),
      id: index, // Fleet hostId — unused by columns
      detail_updated_at: d.lastCheckIn?.toISOString() ?? d.updatedAt.toISOString(),
      label_updated_at: d.lastCheckIn?.toISOString() ?? d.updatedAt.toISOString(),
      policy_updated_at: d.lastCheckIn?.toISOString() ?? d.updatedAt.toISOString(),
      last_enrolled_at: d.installedAt.toISOString(),
      seen_time: d.lastCheckIn?.toISOString() ?? d.installedAt.toISOString(),
      refetch_requested: false,
      hostname: d.hostname,
      uuid: d.id,
      platform: d.platform,
      osquery_version: '',
      orbit_version: '',
      fleet_desktop_version: '',
      scripts_enabled: false,
      os_version: d.osVersion,
      build: '',
      platform_like: d.platform,
      code_name: '',
      uptime: 0,
      memory: 0,
      cpu_type: '',
      cpu_subtype: '',
      cpu_brand: '',
      cpu_physical_cores: 0,
      cpu_logical_cores: 0,
      hardware_vendor: '',
      hardware_model: d.hardwareModel ?? '',
      hardware_version: '',
      hardware_serial: d.serialNumber ?? '',
      computer_name: d.name,
      public_ip: '',
      primary_ip: '',
      primary_mac: '',
      distributed_interval: 0,
      config_tls_refresh: 0,
      logger_tls_period: 0,
      team_id: null,
      pack_stats: [],
      team_name: null,
      users: [],
      gigs_disk_space_available: 0,
      percent_disk_space_available: 0,
      gigs_total_disk_space: 0,
      disk_encryption_enabled: d.diskEncryptionEnabled,
      issues: {},
      mdm: {
        connected_to_fleet: false,
        dep_profile_error: false,
        encryption_key_available: false,
        enrollment_status: '',
      },
      refetch_critical_queries_until: null,
      last_restarted_at: '',
      policies,
      labels: [],
      packs: [],
      batteries: [],
      end_users: [],
      last_mdm_enrolled_at: '',
      last_mdm_checked_in_at: '',
      status: d.isCompliant ? 'online' : 'offline',
      display_text: d.name,
      display_name: d.name,
      vulnerableApps,
      vulnerableAppsCount: d.vulnerableAppsCount,
    } satisfies Host;
  });
};
