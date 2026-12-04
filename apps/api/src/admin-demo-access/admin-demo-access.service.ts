import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { db } from '@matproof/db';
import { sendInviteMemberEmail } from '@matproof/email/lib/invite-member';
import { buildInviteLink } from '@matproof/email/lib/app-url';

const DEMO_ORG_SLUG = 'demo-demo-finanz';

/**
 * Roles grantable on the demo org. Deliberately excludes `owner` and `admin`:
 * a demo user must not be able to touch billing or invite others in.
 */
export const DEMO_ACCESS_ROLES = ['auditor', 'employee', 'contractor'] as const;
export type DemoAccessRole = (typeof DEMO_ACCESS_ROLES)[number];

@Injectable()
export class AdminDemoAccessService {
  private readonly logger = new Logger(AdminDemoAccessService.name);

  private async getDemoOrg() {
    const org = await db.organization.findUnique({
      where: { slug: DEMO_ORG_SLUG },
      select: { id: true, name: true },
    });

    if (!org) {
      throw new NotFoundException(`Demo organization "${DEMO_ORG_SLUG}" not found`);
    }

    return org;
  }

  /**
   * List all demo access users (active members, revoked members, pending invitations)
   */
  async listDemoAccess() {
    const org = await this.getDemoOrg();

    const [members, invitations] = await Promise.all([
      db.member.findMany({
        where: { organizationId: org.id },
        select: {
          id: true,
          userId: true,
          role: true,
          deactivated: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      db.invitation.findMany({
        where: {
          organizationId: org.id,
          status: 'pending',
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    // Fetch user details separately to avoid relation type issues
    const userIds = members.map((m) => m.userId);
    const users = await db.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, email: true, image: true },
    });
    const userMap = new Map(users.map((u: any) => [u.id, u] as const));

    const memberEntries = members.map((m) => {
      const user = userMap.get(m.userId) as any;
      return {
        type: 'member' as const,
        id: m.id,
        email: user?.email ?? '',
        name: user?.name ?? null,
        image: user?.image ?? null,
        status: m.deactivated ? ('revoked' as const) : ('active' as const),
        role: m.role,
        createdAt: m.createdAt,
      };
    });

    const invitationEntries = invitations.map((inv) => ({
      type: 'invitation' as const,
      id: inv.id,
      email: inv.email,
      name: null,
      image: null,
      status: 'pending' as const,
      role: inv.role,
      createdAt: inv.createdAt,
    }));

    return [...invitationEntries, ...memberEntries];
  }

  /**
   * Grant demo access to an email by creating an invitation
   */
  async grantAccess(
    email: string,
    inviterUserId: string,
    role: DemoAccessRole = 'auditor',
  ) {
    const org = await this.getDemoOrg();

    const invitation = await db.invitation.create({
      data: {
        organizationId: org.id,
        email: email.toLowerCase(),
        role,
        status: 'pending',
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
        inviterId: inviterUserId,
      },
    });

    const inviteLink = buildInviteLink(invitation.id);

    await sendInviteMemberEmail({
      inviteeEmail: email.toLowerCase(),
      inviteLink,
      organizationName: org.name,
    });

    this.logger.log(`Granted demo access to ${email} (invitation ${invitation.id})`);

    return invitation;
  }

  /**
   * Revoke a member's demo access (soft deactivate)
   */
  async revokeMember(memberId: string) {
    const org = await this.getDemoOrg();

    const member = await db.member.findFirst({
      where: { id: memberId, organizationId: org.id },
    });

    if (!member) {
      throw new NotFoundException(`Member ${memberId} not found in demo org`);
    }

    await db.member.update({
      where: { id: memberId },
      data: { deactivated: true, isActive: false },
    });

    this.logger.log(`Revoked demo access for member ${memberId}`);

    return { success: true };
  }

  /**
   * Restore a revoked member's demo access
   */
  async restoreMember(memberId: string) {
    const org = await this.getDemoOrg();

    const member = await db.member.findFirst({
      where: { id: memberId, organizationId: org.id },
    });

    if (!member) {
      throw new NotFoundException(`Member ${memberId} not found in demo org`);
    }

    await db.member.update({
      where: { id: memberId },
      data: { deactivated: false, isActive: true },
    });

    this.logger.log(`Restored demo access for member ${memberId}`);

    return { success: true };
  }

  /**
   * Remove a member from the demo org entirely
   */
  async removeMember(memberId: string) {
    const org = await this.getDemoOrg();

    const member = await db.member.findFirst({
      where: { id: memberId, organizationId: org.id },
    });

    if (!member) {
      throw new NotFoundException(`Member ${memberId} not found in demo org`);
    }

    await db.member.delete({ where: { id: memberId } });

    this.logger.log(`Removed member ${memberId} from demo org`);

    return { success: true };
  }

  /**
   * Cancel a pending invitation
   */
  async cancelInvitation(invitationId: string) {
    const org = await this.getDemoOrg();

    const invitation = await db.invitation.findFirst({
      where: { id: invitationId, organizationId: org.id },
    });

    if (!invitation) {
      throw new NotFoundException(`Invitation ${invitationId} not found in demo org`);
    }

    await db.invitation.delete({ where: { id: invitationId } });

    this.logger.log(`Cancelled demo invitation ${invitationId}`);

    return { success: true };
  }
}
