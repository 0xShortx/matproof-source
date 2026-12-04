'use server';

import { enforcePlanLimit } from '@/lib/plan-limits';
import { auth } from '@/utils/auth';
import { sendInviteMemberEmail } from '@matproof/email/lib/invite-member';
import { buildInviteLink } from '@matproof/email/lib/app-url';
import { db } from '@db/server';
import { headers } from 'next/headers';

export const sendInvitationEmailToExistingMember = async ({
  email,
  organizationId,
  roles,
}: {
  email: string;
  organizationId: string;
  roles: string[];
}) => {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.session) {
      throw new Error('Authentication required.');
    }

    const currentUserId = session.session.userId;
    const currentUserMember = await db.member.findFirst({
      where: {
        organizationId: organizationId,
        userId: currentUserId,
        deactivated: false,
      },
    });

    if (!currentUserMember) {
      throw new Error("You don't have permission to send invitations.");
    }

    const isAdmin =
      currentUserMember.role.includes('admin') || currentUserMember.role.includes('owner');
    const isAuditor = currentUserMember.role.includes('auditor');

    if (!isAdmin && !isAuditor) {
      throw new Error("You don't have permission to send invitations.");
    }

    if (isAuditor && !isAdmin) {
      const onlyAuditorRole = roles.length === 1 && roles[0] === 'auditor';
      if (!onlyAuditorRole) {
        throw new Error("Auditors can only add users with the 'auditor' role.");
      }
    }

    // Get organization name and locale
    const organization = await db.organization.findUnique({
      where: { id: organizationId },
      select: { name: true, locale: true },
    });

    if (!organization) {
      throw new Error('Organization not found.');
    }

    // Enforce plan limit before creating invitation
    await enforcePlanLimit(organizationId, 'member');

    const recentInvite = await db.invitation.findFirst({
      where: {
        organizationId,
        email: email.toLowerCase(),
        status: 'pending',
        createdAt: { gte: new Date(Date.now() - 30_000) },
      },
      select: { id: true },
    });
    if (recentInvite) {
      return { success: true, deduplicated: true };
    }

    // Generate invitation using Better Auth
    // Note: This might fail if member already exists, so we'll create invitation manually
    const invitation = await db.invitation.create({
      data: {
        email: email.toLowerCase(),
        organizationId,
        role: roles.length === 1 ? roles[0] : roles.join(','),
        status: 'pending',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
        inviterId: currentUserId,
      },
    });

    const inviteLink = buildInviteLink(invitation.id);

    // Send the invitation email
    await sendInviteMemberEmail({
      inviteeEmail: email.toLowerCase(),
      inviteLink,
      organizationName: organization.name,
      locale: (organization.locale ?? 'en') as 'en' | 'de',
    });

    return { success: true };
  } catch (error) {
    console.error('Error sending invitation email:', error);
    throw error;
  }
};
