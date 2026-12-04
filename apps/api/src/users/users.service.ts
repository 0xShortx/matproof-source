import { Injectable, ForbiddenException, Logger } from '@nestjs/common';
import { db } from '@matproof/db';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  async deleteUser(userId: string) {
    // Check if user is sole owner of any organization
    const ownedOrgs = await db.member.findMany({
      where: {
        userId,
        role: { contains: 'owner' },
      },
      include: {
        organization: {
          include: {
            members: {
              where: {
                role: { contains: 'owner' },
              },
            },
          },
        },
      },
    });

    const soleOwnerOrgs = ownedOrgs.filter(
      (m) => m.organization.members.length === 1,
    );

    if (soleOwnerOrgs.length > 0) {
      const orgNames = soleOwnerOrgs.map((m) => m.organization.name).join(', ');
      throw new ForbiddenException(
        `Cannot delete account: you are the sole owner of: ${orgNames}. Transfer ownership first.`,
      );
    }

    // Delete user - cascades handle sessions, accounts, memberships
    await db.user.delete({
      where: { id: userId },
    });

    this.logger.log(`User ${userId} account deleted (GDPR Art. 17)`);

    return {
      message: 'User account has been permanently deleted',
      deletedAt: new Date().toISOString(),
    };
  }
}
