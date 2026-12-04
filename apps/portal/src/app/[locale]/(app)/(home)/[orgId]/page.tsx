'use server';

import { auth } from '@/app/lib/auth';
import type { FleetPolicyResult, Member } from '@db';
import { db } from '@db/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { OrganizationDashboard } from './components/OrganizationDashboard';
import type { FleetPolicy, Host } from './types';

const MDM_POLICY_ID = -9999;

const CHECK_LABELS: Record<string, string> = {
  disk_encryption: 'Disk Encryption',
  antivirus: 'Antivirus',
  password_policy: 'Password Policy',
  screen_lock: 'Screen Lock',
  firewall: 'Firewall',
  os_patch_freshness: 'OS Patch Freshness',
  av_signature_freshness: 'Antivirus Definitions',
  backup: 'Backup',
  mdm_enrollment: 'MDM Enrollment',
  idle_lock_verified: 'Idle Lock Enforced',
  installed_apps: 'No Critical CVEs in Installed Software',
};

export default async function OrganizationPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;

  // Auth check with error handling
  const session = await auth.api
    .getSession({
      headers: await headers(),
    })
    .catch((error) => {
      console.error('Error getting session:', error);
      redirect('/');
    });

  if (!session?.user) {
    redirect('/auth');
  }

  // Fetch member with error handling
  let member;

  try {
    member = await db.member.findFirst({
      where: {
        userId: session!.user.id,
        organizationId: orgId,
        deactivated: false,
      },
      include: {
        user: true,
        organization: true,
      },
    });
  } catch (error) {
    console.error('Error fetching member:', error);
    redirect('/');
  }

  // Member check - redirect happens outside try-catch
  if (!member) {
    redirect('/');
  }

  const fleetData = await getDevicePolicies(member);

  return (
    <OrganizationDashboard
      key={orgId}
      organizationId={orgId}
      member={member}
      fleetPolicies={fleetData.fleetPolicies}
      host={fleetData.device}
    />
  );
}

/**
 * Returns the matproof device-agent's compliance state for this employee
 * shaped as Fleet's legacy Host + FleetPolicy[] so the existing
 * OrganizationDashboard renders without changes. The agent populates the
 * Device row on first check-in (paired via /auth?device_auth=true) — until
 * then we return null/empty and the dashboard shows "no device" state.
 *
 * FleetPolicyResult overlay (manual auditor pass/fail overrides) is
 * preserved so admins can still mark a checked-as-failing policy as
 * resolved with attached evidence.
 */
const getDevicePolicies = async (
  member: Member,
): Promise<{ fleetPolicies: FleetPolicy[]; device: Host | null }> => {
  let device;
  try {
    device = await db.device.findFirst({
      where: { memberId: member.id },
      orderBy: { lastCheckIn: 'desc' },
    });
  } catch (error) {
    console.error('Error fetching device for member:', error);
    return { fleetPolicies: [], device: null };
  }

  if (!device) {
    return { fleetPolicies: [], device: null };
  }

  // Build the policies array from the device's boolean check fields.
  // Tier 1 / Tier 3 fields are nullable — omit when the agent hasn't
  // reported them yet (rather than render a bogus "fail").
  const platform = (device.platform as string).toLowerCase();
  const isMacOS = platform === 'macos';

  const checkRows: Array<{ key: string; passed: boolean }> = [
    { key: 'disk_encryption', passed: device.diskEncryptionEnabled },
    { key: 'antivirus', passed: device.antivirusEnabled },
    { key: 'password_policy', passed: device.passwordPolicySet },
    { key: 'screen_lock', passed: device.screenLockEnabled },
    ...(device.firewallEnabled !== null
      ? [{ key: 'firewall', passed: device.firewallEnabled }]
      : []),
    ...(device.osPatchFresh !== null
      ? [{ key: 'os_patch_freshness', passed: device.osPatchFresh }]
      : []),
    ...(device.avSignatureFresh !== null
      ? [{ key: 'av_signature_freshness', passed: device.avSignatureFresh }]
      : []),
    ...(device.backupRecent !== null
      ? [{ key: 'backup', passed: device.backupRecent }]
      : []),
    ...(device.mdmEnrolled !== null
      ? [{ key: 'mdm_enrollment', passed: device.mdmEnrolled }]
      : []),
    ...(device.idleLockVerified !== null
      ? [{ key: 'idle_lock_verified', passed: device.idleLockVerified }]
      : []),
    ...(device.vulnerableAppsCount !== null
      ? [{ key: 'installed_apps', passed: device.vulnerableAppsCount === 0 }]
      : []),
  ];

  const policies: FleetPolicy[] = checkRows.map((row, idx) => ({
    id: idx + 1,
    name: CHECK_LABELS[row.key] ?? row.key,
    response: row.passed ? 'pass' : 'fail',
  }));

  if (isMacOS && device.mdmEnrolled !== null) {
    policies.push({
      id: MDM_POLICY_ID,
      name: 'MDM Enabled',
      response: device.mdmEnrolled ? 'pass' : 'fail',
    });
  }

  // Overlay manual FleetPolicyResult overrides (auditor-marked pass/attached
  // evidence) — kept for backwards compat with existing override rows. New
  // overrides won't be created since the table is keyed on Fleet IDs and
  // we now generate the IDs locally.
  const fleetPolicyResults = await getFleetPolicyResults(member.organizationId);

  return {
    device: bridgeDeviceToHost(device),
    fleetPolicies: policies.map((policy) => {
      const policyResult = fleetPolicyResults.find((result) => result.fleetPolicyId === policy.id);
      return {
        ...policy,
        response:
          policy.response === 'pass' || policyResult?.fleetPolicyResponse === 'pass'
            ? 'pass'
            : 'fail',
        attachments: policyResult?.attachments || [],
      };
    }),
  };
};

/**
 * Maps a matproof Device row into Fleet's legacy Host shape so the existing
 * OrganizationDashboard component can render unchanged. Most fields aren't
 * read downstream — only computer_name and the policies/disk_encryption
 * surface area is actually used. The rest are filled with sensible defaults
 * so the type satisfies.
 */
function bridgeDeviceToHost(device: NonNullable<Awaited<ReturnType<typeof db.device.findFirst>>>): Host {
  return {
    created_at: device.installedAt.toISOString(),
    updated_at: device.updatedAt.toISOString(),
    software: [],
    software_updated_at: device.lastCheckIn?.toISOString() ?? device.updatedAt.toISOString(),
    id: 0,
    detail_updated_at: device.lastCheckIn?.toISOString() ?? device.updatedAt.toISOString(),
    label_updated_at: device.lastCheckIn?.toISOString() ?? device.updatedAt.toISOString(),
    policy_updated_at: device.lastCheckIn?.toISOString() ?? device.updatedAt.toISOString(),
    last_enrolled_at: device.installedAt.toISOString(),
    seen_time: device.lastCheckIn?.toISOString() ?? device.installedAt.toISOString(),
    refetch_requested: false,
    hostname: device.hostname,
    uuid: device.id,
    platform: device.platform,
    osquery_version: '',
    orbit_version: '',
    fleet_desktop_version: '',
    scripts_enabled: false,
    os_version: device.osVersion,
    build: '',
    platform_like: device.platform,
    code_name: '',
    uptime: 0,
    memory: 0,
    cpu_type: '',
    cpu_subtype: '',
    cpu_brand: '',
    cpu_physical_cores: 0,
    cpu_logical_cores: 0,
    hardware_vendor: '',
    hardware_model: device.hardwareModel ?? '',
    hardware_version: '',
    hardware_serial: device.serialNumber ?? '',
    computer_name: device.name,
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
    disk_encryption_enabled: device.diskEncryptionEnabled,
    issues: {},
    mdm: {
      connected_to_fleet: device.mdmEnrolled === true,
      dep_profile_error: false,
      encryption_key_available: false,
      enrollment_status: device.mdmEnrolled === true ? 'On' : 'Off',
    },
    refetch_critical_queries_until: null,
    last_restarted_at: '',
    policies: [],
    labels: [],
    packs: [],
    batteries: [],
    end_users: [],
    last_mdm_enrolled_at: '',
    last_mdm_checked_in_at: '',
    status: device.isCompliant ? 'online' : 'offline',
    display_text: device.name,
    display_name: device.name,
  };
}

const getFleetPolicyResults = async (organizationId: string): Promise<FleetPolicyResult[]> => {
  try {
    const portalBase = process.env.NEXT_PUBLIC_BETTER_AUTH_URL?.replace(/\/$/, '');
    const url = `${portalBase}/api/fleet-policy?organizationId=${organizationId}`;

    // Convert ReadonlyHeaders to a plain object for fetch
    const headersList = await headers();
    const headersObject: Record<string, string> = {};
    headersList.forEach((value, key) => {
      headersObject[key] = value;
    });

    const res = await fetch(url, {
      method: 'GET',
      headers: headersObject,
      cache: 'no-store',
    });

    if (!res.ok) {
      console.error('Failed to fetch fleet policy results', res.status, await res.text());
      return [];
    }

    const json = (await res.json()) as { success?: boolean; data?: FleetPolicyResult[] };
    return json.data ?? [];
  } catch (error) {
    console.error('Error fetching fleet policy results', error);
    return [];
  }
};
