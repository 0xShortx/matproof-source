import type { Prisma } from '@matproof/db';
import { archiveAndPurgeAuditLogs } from '../audit/audit-retention';
import { DEMO_EMAIL_DOMAIN } from './demo-sandbox.constants';

type CleanupDb = {
  organization: Pick<Prisma.TransactionClient['organization'], 'findMany' | 'delete'>;
  member: Pick<Prisma.TransactionClient['member'], 'findMany'>;
  user: Pick<Prisma.TransactionClient['user'], 'deleteMany'>;
  $transaction: <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>, opts?: { timeout?: number }) => Promise<T>;
};

/**
 * Where-clause for sandboxes that are due for deletion. `demoExpiresAt: { lt }`
 * never matches NULL, so the template (demoExpiresAt null) can never match.
 */
export function expiredDemoOrgWhere(now: Date): Prisma.OrganizationWhereInput {
  return { isDemo: true, demoExpiresAt: { not: null, lt: now } };
}

/**
 * Delete one sandbox the same way the account-closure processor deletes an org
 * (InternalClosuresService.executeClosure): purge the audit chain and delete
 * the org in one transaction, then delete users left without any membership.
 * Sandboxes never have Stripe objects, so the Stripe steps do not apply.
 *
 * Only users on the demo email domain are ever deleted, as a second fence.
 */
export async function deleteDemoOrganization(db: CleanupDb, organizationId: string): Promise<{ usersDeleted: number }> {
  const members = await db.member.findMany({ where: { organizationId }, select: { userId: true } });
  const userIds = members.map((m) => m.userId);

  await db.$transaction(
    async (tx) => {
      // Re-check inside the transaction: never delete a non-demo org, never the template.
      const org = await tx.organization.findUnique({
        where: { id: organizationId },
        select: { isDemo: true, demoExpiresAt: true, name: true },
      });
      if (!org) return;
      if (!org.isDemo || !org.demoExpiresAt) {
        throw new Error(`refusing to delete ${organizationId}: not an expiring demo sandbox`);
      }
      // Sandbox history is throwaway sample activity: drop, do not retain.
      await archiveAndPurgeAuditLogs(tx, organizationId, { archive: false, organizationName: org.name });
      await tx.organization.delete({ where: { id: organizationId } });
    },
    { timeout: 60_000 },
  );

  if (userIds.length === 0) return { usersDeleted: 0 };
  const { count } = await db.user.deleteMany({
    where: {
      id: { in: userIds },
      email: { endsWith: `@${DEMO_EMAIL_DOMAIN}` },
      members: { none: {} },
    },
  });
  return { usersDeleted: count };
}

export async function cleanupExpiredDemoOrgs(
  db: CleanupDb,
  now: Date = new Date(),
  log: (msg: string, data?: Record<string, unknown>) => void = () => {},
): Promise<{ deleted: number; failed: number }> {
  const due = await db.organization.findMany({
    where: expiredDemoOrgWhere(now),
    select: { id: true },
    take: 500,
  });
  let deleted = 0;
  let failed = 0;
  for (const org of due) {
    try {
      const { usersDeleted } = await deleteDemoOrganization(db, org.id);
      deleted++;
      log('demo sandbox deleted', { organizationId: org.id, usersDeleted });
    } catch (err) {
      failed++;
      log('demo sandbox delete failed', { organizationId: org.id, error: String(err) });
    }
  }
  return { deleted, failed };
}
