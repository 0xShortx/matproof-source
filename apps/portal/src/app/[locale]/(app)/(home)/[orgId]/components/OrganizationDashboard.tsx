import type { Member, Organization, User } from '@db';
import { db } from '@db/server';
import { NoAccessMessage } from '../../components/NoAccessMessage';
import type { FleetPolicy, Host } from '../types';
import { EmployeeTasksList } from './EmployeeTasksList';

// Helper to check if we're in dev bypass mode
const isDevBypass = () => process.env.NEXT_PUBLIC_SKIP_AUTH === 'true';

// Define the type for the member prop passed from Overview
interface MemberWithUserOrg extends Member {
  user: User;
  organization: Organization;
}

interface OrganizationDashboardProps {
  organizationId: string;
  member: MemberWithUserOrg; // Pass the full member object for user info etc.
  fleetPolicies: FleetPolicy[];
  host: Host | null;
}

export async function OrganizationDashboard({
  organizationId,
  member,
  fleetPolicies,
  host,
}: OrganizationDashboardProps) {
  // Fetch policies specific to the selected organization
  const policies = await db.policy.findMany({
    where: {
      organizationId: organizationId,
      isRequiredToSign: true, // Keep original logic for required policies
      status: 'published',
    },
  });

  // SKIPPED: Training videos fetch removed - not needed for MVP

  // DEV MODE: Render actual dashboard with empty data
  if (isDevBypass()) {
    return (
      <EmployeeTasksList
        organizationId={organizationId}
        policies={[]} // Empty policies for dev
        member={member}
        fleetPolicies={fleetPolicies}
        host={host}
      />
    );
  }

  // Get Org first to get the label id.
  const org = await db.organization.findUnique({
    where: {
      id: organizationId,
    },
  });

  if (!org) {
    return <NoAccessMessage />;
  }

  // Display tasks without welcome message for cleaner UI
  return (
    <EmployeeTasksList
      organizationId={organizationId}
      policies={policies}
      member={member} // Pass the member object down
      fleetPolicies={fleetPolicies}
      host={host}
    />
  );
}
