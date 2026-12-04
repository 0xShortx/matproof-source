// delete-organization-action.ts

'use server';

import { archiveAndPurgeAuditLogs } from '@/lib/audit-retention';
import { stripe } from '@/lib/stripe';
import { logger } from '@/utils/logger';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { authActionClient } from '../safe-action';
import { deleteOrganizationSchema } from '../schema';

type DeleteOrganizationResult = {
  success: boolean;
  error?: string;
  redirect?: string;
};

export const deleteOrganizationAction = authActionClient
  .inputSchema(deleteOrganizationSchema)
  .metadata({
    name: 'delete-organization',
    track: {
      event: 'delete-organization',
      channel: 'server',
    },
  })
  .action(async ({ parsedInput, ctx }): Promise<DeleteOrganizationResult> => {
    const { organizationId } = parsedInput;
    const { session, user } = ctx;

    if (!organizationId || organizationId !== session.activeOrganizationId) {
      return { success: false, error: 'Invalid organization' };
    }

    const member = await db.member.findFirst({
      where: {
        organizationId,
        userId: user.id,
        role: { contains: 'owner' },
      },
      select: { id: true },
    });

    if (!member) {
      logger.warn('[delete-organization] forbidden — non-owner attempted delete', {
        organizationId,
        userId: user.id,
      });
      return {
        success: false,
        error: 'Only organization owners can delete the organization',
      };
    }

    const org = await db.organization.findUnique({
      where: { id: organizationId },
      select: {
        id: true,
        name: true,
        plan: true,
        billing: {
          select: {
            stripeCustomerId: true,
            stripeSubscriptionId: true,
          },
        },
        _count: { select: { members: true } },
      },
    });

    if (!org) {
      return { success: false, error: 'Organization not found' };
    }

    const subId = org.billing?.stripeSubscriptionId ?? null;
    let stripeResult: 'canceled' | 'no_subscription' | 'no_client' = 'no_subscription';

    if (subId) {
      if (!stripe) {
        logger.error('[delete-organization] stripe client missing, refusing to delete', {
          organizationId,
          subscriptionId: subId,
        });
        return {
          success: false,
          error: 'Billing service unavailable — please contact support before deleting.',
        };
      }
      try {
        await stripe.subscriptions.cancel(
          subId,
          { prorate: true },
          { idempotencyKey: `org-cancel-${organizationId}-${subId}` },
        );
        stripeResult = 'canceled';
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        logger.error('[delete-organization] stripe cancellation failed', {
          organizationId,
          subscriptionId: subId,
          error: message,
        });
        return {
          success: false,
          error: 'Could not cancel your subscription. Please contact support before deleting.',
        };
      }
    }

    // Permanent record (survives the cascade by going to logs + PostHog via metadata.track)
    logger.warn('[delete-organization] org deleted', {
      organizationId,
      orgName: org.name,
      plan: org.plan,
      memberCount: org._count.members,
      deletedByUserId: user.id,
      deletedByEmail: user.email,
      stripeCustomerId: org.billing?.stripeCustomerId ?? null,
      stripeSubscriptionId: subId,
      stripeResult,
    });

    // AuditLog.organization is onDelete: Restrict — archive + purge the
    // chain in the same transaction as the org delete, or the delete fails
    // for every org that has at least one audit row (i.e. almost all).
    try {
      await db.$transaction(async (tx) => {
        await archiveAndPurgeAuditLogs(tx, organizationId, {
          archive: true,
          organizationName: org.name ?? null,
        });
        await tx.organization.delete({ where: { id: organizationId } });
      });
    } catch (err) {
      logger.error('[delete-organization] db delete failed after stripe cancel', {
        organizationId,
        subscriptionId: subId,
        error: err instanceof Error ? err.message : String(err),
      });
      return {
        success: false,
        error: 'Subscription cancelled, but deletion failed. Please contact support.',
      };
    }

    revalidatePath(`/${organizationId}`);

    return { success: true };
  });
