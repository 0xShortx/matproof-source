import { PlanLimitBanner } from '@/components/plan-limit-banner';
import { auth } from '@/utils/auth';
import { db } from '@db/server';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { PLAN_LIMITS } from '@/lib/pricing';
import { PeopleFindingsList } from './all/components/PeopleFindingsList';
import { TeamMembers } from './all/components/TeamMembers';
import { PeoplePageTabs } from './components/PeoplePageTabs';
import { EmployeesOverview } from './dashboard/components/EmployeesOverview';
import { DeviceAgentEmptyState } from './devices/components/DeviceAgentEmptyState';
import { DeviceComplianceChart } from './devices/components/DeviceComplianceChart';
import { DeviceFrameworkCoverage } from './devices/components/DeviceFrameworkCoverage';
import { EmployeeDevicesList } from './devices/components/EmployeeDevicesList';
import { getEmployeeDevices } from './devices/data';
import type { Host } from './devices/types';

export default async function PeoplePage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.session.activeOrganizationId) {
    return redirect('/');
  }

  const currentUserMember = await db.member.findFirst({
    where: {
      organizationId: orgId,
      userId: session.user.id,
    },
  });
  const currentUserRoles = currentUserMember?.role?.split(',').map((r) => r.trim()) ?? [];
  const canManageMembers = currentUserRoles.some((role) => ['owner', 'admin'].includes(role));
  const isAuditor = currentUserRoles.includes('auditor');
  const canInviteUsers = canManageMembers || isAuditor;
  const isCurrentUserOwner = currentUserRoles.includes('owner');

  // Check if there are employees to show the Employee Tasks tab
  const allMembers = await db.member.findMany({
    where: {
      organizationId: orgId,
      deactivated: false,
    },
  });

  const employees = allMembers.filter((member) => {
    const roles = member.role.includes(',') ? member.role.split(',') : [member.role];
    return roles.includes('employee') || roles.includes('contractor');
  });

  const showEmployeeTasks = employees.length > 0;

  // Fetch devices data
  let devices: Host[] = [];
  try {
    const fetchedDevices = await getEmployeeDevices();
    devices = fetchedDevices || [];
  } catch (error) {
    console.error('Error fetching employee devices:', error);
    devices = [];
  }

  // Fetch plan limits for banner
  const orgData = await db.organization.findUnique({
    where: { id: orgId },
    select: { plan: true },
  });
  const plan = (orgData?.plan ?? 'free') as keyof typeof PLAN_LIMITS;
  const limits = PLAN_LIMITS[plan];

  return (
    <div className="space-y-4">
      <PlanLimitBanner
        current={allMembers.length}
        max={limits.maxEmployees}
        resource="team member"
        orgId={orgId}
      />
    <PeoplePageTabs
      peopleContent={
        <TeamMembers
          canManageMembers={canManageMembers}
          canInviteUsers={canInviteUsers}
          isAuditor={isAuditor}
          isCurrentUserOwner={isCurrentUserOwner}
        />
      }
      employeeTasksContent={showEmployeeTasks ? <EmployeesOverview /> : null}
      devicesContent={
        devices.length === 0 ? (
          <DeviceAgentEmptyState />
        ) : (
          <>
            <DeviceComplianceChart devices={devices} />
            <DeviceFrameworkCoverage organizationId={orgId} />
            <EmployeeDevicesList devices={devices} isCurrentUserOwner={isCurrentUserOwner} />
          </>
        )
      }
      findingsContent={<PeopleFindingsList />}
      showEmployeeTasks={showEmployeeTasks}
    />
    </div>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'People',
  };
}
