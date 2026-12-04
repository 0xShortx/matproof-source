import { auth } from '@/utils/auth';

import {
  type TrainingVideo,
  trainingVideos as trainingVideosData,
} from '@/lib/data/training-videos';
import type { EmployeeTrainingVideoCompletion, Member, User } from '@db';
import { db } from '@db/server';
import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { redirect } from 'next/navigation';
import { Employee } from './components/Employee';
import type { Host } from '../devices/types';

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

export default async function EmployeeDetailsPage({
  params,
}: {
  params: Promise<{ employeeId: string; orgId: string }>;
}) {
  const { employeeId, orgId } = await params;

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  const currentUserMember = await db.member.findFirst({
    where: {
      organizationId: orgId,
      userId: session?.user?.id,
    },
  });

  const canEditMembers =
    currentUserMember?.role.includes('owner') || currentUserMember?.role.includes('admin') || false;

  if (!orgId) {
    redirect('/');
  }

  const policies = await getPoliciesTasks(employeeId);
  const employeeTrainingVideos = await getTrainingVideos(employeeId);
  const employee = await getEmployee(employeeId);

  // If employee doesn't exist, show 404 page
  if (!employee) {
    notFound();
  }

  // Get organization for certificate generation
  const organization = await db.organization.findUnique({
    where: { id: orgId },
  });

  if (!organization) {
    notFound();
  }

  const { fleetPolicies, device } = await getDevicePolicies(employee);

  return (
    <PageLayout
      header={
        <PageHeader
          title={employee.user.name ?? 'Employee'}
          breadcrumbs={[
            { label: 'People', href: `/${orgId}/people` },
            { label: employee.user.name ?? 'Employee', isCurrent: true },
          ]}
        />
      }
    >
      <Employee
        employee={employee}
        policies={policies}
        trainingVideos={employeeTrainingVideos}
        fleetPolicies={fleetPolicies}
        host={device}
        canEdit={canEditMembers}
        organization={organization}
      />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Employee Details',
  };
}

const getEmployee = async (employeeId: string) => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  const organizationId = session?.session.activeOrganizationId;

  if (!organizationId) {
    redirect('/');
  }

  const employee = await db.member.findFirst({
    where: {
      id: employeeId,
      organizationId,
    },
    include: {
      user: true,
    },
  });

  return employee;
};

const getPoliciesTasks = async (employeeId: string) => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  const organizationId = session?.session.activeOrganizationId;

  if (!organizationId) {
    redirect('/');
  }

  const policies = await db.policy.findMany({
    where: {
      organizationId: organizationId,
      status: 'published',
      isRequiredToSign: true,
      isArchived: false,
    },
    orderBy: {
      name: 'asc',
    },
  });

  return policies;
};

const getTrainingVideos = async (employeeId: string) => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  const organizationId = session?.session.activeOrganizationId;

  if (!organizationId) {
    redirect('/');
  }

  const employeeTrainingVideos = await db.employeeTrainingVideoCompletion.findMany({
    where: {
      memberId: employeeId,
    },
    orderBy: {
      videoId: 'asc',
    },
  });

  return employeeTrainingVideos
    .map((dbVideo) => {
      const videoMetadata = trainingVideosData.find(
        (metadataVideo) => metadataVideo.id === dbVideo.videoId,
      );

      if (videoMetadata) {
        return {
          ...dbVideo,
          metadata: videoMetadata,
        };
      }
      return null;
    })
    .filter(
      (
        video,
      ): video is EmployeeTrainingVideoCompletion & {
        metadata: TrainingVideo;
      } => video !== null,
    );
};

/**
 * Returns the matproof device-agent's compliance state for this employee
 * shaped as Fleet's legacy Host + FleetPolicy[] so the existing Employee
 * component renders unchanged. Replaces the prior FleetDM-API-backed
 * lookup that depended on member.fleetDmLabelId.
 *
 * The FleetPolicyResult overlay (manual auditor pass/attached-evidence
 * overrides) is preserved so existing override rows continue to work.
 */
const getDevicePolicies = async (member: Member & { user: User }) => {
  const device = await db.device.findFirst({
    where: { memberId: member.id },
    orderBy: { lastCheckIn: 'desc' },
  });

  if (!device) {
    return { fleetPolicies: [], device: null };
  }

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

  const policies = checkRows.map((row, idx) => ({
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

  const results = await db.fleetPolicyResult.findMany({
    where: {
      organizationId: member.organizationId,
      userId: member.userId,
    },
    orderBy: { createdAt: 'desc' },
  });

  return {
    fleetPolicies: policies.map((policy) => {
      const policyResult = results.find((result) => result.fleetPolicyId === policy.id);
      return {
        ...policy,
        response:
          policy.response === 'pass' || policyResult?.fleetPolicyResponse === 'pass'
            ? 'pass'
            : 'fail',
        attachments: policyResult?.attachments || [],
      };
    }),
    device: bridgeDeviceToHost(device),
  };
};

function bridgeDeviceToHost(
  device: NonNullable<Awaited<ReturnType<typeof db.device.findFirst>>>,
): Host {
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
