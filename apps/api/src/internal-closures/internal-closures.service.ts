import { Injectable, Logger } from '@nestjs/common';
import { db } from '@matproof/db';
import { StripeService } from '../stripe/stripe.service';
import { archiveAndPurgeAuditLogs } from '../audit/audit-retention';

type ClosureSummary = {
  orgId: string;
  orgName: string;
  ownerEmail: string | null;
  stripeResult: 'canceled' | 'already_canceled' | 'no_subscription' | 'error';
  userDeleted: boolean;
};

type ReminderSummary = {
  orgId: string;
  daysLeft: 7 | 3 | 1;
  ownerEmail: string | null;
};

@Injectable()
export class InternalClosuresService {
  private readonly logger = new Logger(InternalClosuresService.name);

  constructor(private readonly stripeService: StripeService) {}

  /**
   * Daily processor:
   *   - Hard-deletes orgs whose grace period has elapsed
   *   - Sends 7/3/1-day reminder emails to upcoming closures
   *
   * Idempotent given consistent scheduling: closures schedule for 23:59:59
   * UTC on a target date, the cron fires at 02:00 UTC, so the integer
   * "days until closure" stays stable across reruns within the same day.
   */
  async processDaily(opts?: { dryRun?: boolean }) {
    const dryRun = opts?.dryRun ?? false;
    const now = new Date();

    const dueOrgs = await db.organization.findMany({
      where: {
        closureScheduledFor: { lte: now },
        closureRequestedAt: { not: null },
      },
      select: {
        id: true,
        name: true,
        closureScheduledFor: true,
        closureRequestedByUserId: true,
        billing: {
          select: { stripeCustomerId: true, stripeSubscriptionId: true },
        },
        pentestSubscription: {
          select: { stripeSubscriptionId: true, status: true },
        },
      },
    });

    const closed: ClosureSummary[] = [];
    for (const org of dueOrgs) {
      if (dryRun) {
        closed.push({
          orgId: org.id,
          orgName: org.name,
          ownerEmail: null,
          stripeResult: 'no_subscription',
          userDeleted: false,
        });
        continue;
      }
      try {
        const summary = await this.executeClosure(org.id);
        closed.push(summary);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        this.logger.error('[account-closure] processor failed for org', {
          organizationId: org.id,
          error: message,
        });
      }
    }

    const reminders = dryRun ? [] : await this.sendReminders();

    return { closedCount: closed.length, remindersSent: reminders.length, closed, reminders };
  }

  /**
   * Execute a single closure end-to-end:
   *   1. Cancel main Stripe subscription (immediately — grace already elapsed)
   *   2. Cancel pentest subscription if any
   *   3. Snapshot owner emails BEFORE delete (so we can email them after)
   *   4. Delete the organization (cascade wipes Member, billing, workspace data)
   *   5. Delete orphaned User rows (users whose only Member was in this org)
   *   6. Send final goodbye email
   *   7. Permanent log line for audit
   */
  async executeClosure(organizationId: string): Promise<ClosureSummary> {
    const org = await db.organization.findUnique({
      where: { id: organizationId },
      select: {
        id: true,
        name: true,
        plan: true,
        closureRequestedByUserId: true,
        billing: {
          select: { stripeCustomerId: true, stripeSubscriptionId: true },
        },
        pentestSubscription: {
          select: { stripeSubscriptionId: true, status: true },
        },
        members: {
          select: {
            userId: true,
            role: true,
            user: { select: { id: true, email: true, name: true } },
          },
        },
      },
    });

    if (!org) {
      throw new Error(`Organization ${organizationId} not found`);
    }

    const stripe = this.stripeService.getClient();
    let stripeResult: ClosureSummary['stripeResult'] = 'no_subscription';
    const subId = org.billing?.stripeSubscriptionId;
    if (subId) {
      try {
        await stripe.subscriptions.cancel(subId, { prorate: false });
        stripeResult = 'canceled';
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (/No such subscription|already canceled|resource_missing/i.test(message)) {
          stripeResult = 'already_canceled';
        } else {
          stripeResult = 'error';
          this.logger.error('[account-closure] stripe cancel failed', {
            organizationId,
            subscriptionId: subId,
            error: message,
          });
          // Continue with the delete — Stripe error shouldn't strand the data
          // forever. Customer can dispute charges with their bank if needed.
        }
      }
    }

    const pentestSubId = org.pentestSubscription?.stripeSubscriptionId;
    if (pentestSubId && org.pentestSubscription?.status === 'active') {
      try {
        await stripe.subscriptions.cancel(pentestSubId, { prorate: false });
      } catch (err) {
        this.logger.error('[account-closure] pentest stripe cancel failed', {
          organizationId,
          pentestSubscriptionId: pentestSubId,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    // Snapshot owner email(s) before we delete — used for the goodbye email.
    const owners = org.members.filter((m) => m.role?.includes('owner'));
    const ownerEmail = owners[0]?.user.email ?? null;
    const ownerName = owners[0]?.user.name ?? null;

    // Users for whom this org is their only membership become orphan rows
    // after the cascade. Collect them and delete after the org delete.
    const orgUserIds = org.members.map((m) => m.userId);
    const orphanCandidates = await db.member.groupBy({
      by: ['userId'],
      where: { userId: { in: orgUserIds } },
      _count: { userId: true },
    });
    const orphansToDelete = orphanCandidates
      .filter((row) => row._count.userId === 1)
      .map((row) => row.userId);

    // AuditLog is onDelete: Restrict — archive + purge the chain first, in the
    // same transaction as the org delete.
    await db.$transaction(async (tx) => {
      await archiveAndPurgeAuditLogs(tx, organizationId, {
        archive: true,
        organizationName: org.name ?? null,
      });
      await tx.organization.delete({ where: { id: organizationId } });
    });

    let userDeleted = false;
    if (orphansToDelete.length > 0) {
      const { count } = await db.user.deleteMany({
        where: { id: { in: orphansToDelete } },
      });
      userDeleted = count > 0;
    }

    this.logger.warn('[account-closure] processed', {
      organizationId,
      orgName: org.name,
      requestedByUserId: org.closureRequestedByUserId,
      stripeCustomerId: org.billing?.stripeCustomerId ?? null,
      stripeSubscriptionId: subId ?? null,
      stripeResult,
      orphanUsersDeleted: orphansToDelete.length,
    });

    if (ownerEmail) {
      void this.sendGoodbyeEmail({
        email: ownerEmail,
        name: ownerName,
        orgName: org.name,
      });
    }

    return {
      orgId: organizationId,
      orgName: org.name,
      ownerEmail,
      stripeResult,
      userDeleted,
    };
  }

  /**
   * Send reminder emails for closures landing in 7, 3, or 1 day. Idempotent
   * because the day-bucket is computed from `closureScheduledFor` which is
   * fixed at request time (23:59:59 UTC of the target date) and the cron
   * runs once daily.
   */
  private async sendReminders(): Promise<ReminderSummary[]> {
    const orgs = await db.organization.findMany({
      where: {
        closureScheduledFor: { gt: new Date() },
        closureRequestedAt: { not: null },
      },
      select: {
        id: true,
        name: true,
        closureScheduledFor: true,
        members: {
          where: { role: { contains: 'owner' } },
          select: { user: { select: { email: true, name: true } } },
          take: 1,
        },
      },
    });

    const sent: ReminderSummary[] = [];
    const msPerDay = 24 * 60 * 60 * 1000;
    const now = Date.now();

    for (const org of orgs) {
      if (!org.closureScheduledFor) continue;
      const daysLeft = Math.floor(
        (org.closureScheduledFor.getTime() - now) / msPerDay,
      );
      if (daysLeft !== 7 && daysLeft !== 3 && daysLeft !== 1) continue;

      const owner = org.members[0]?.user;
      if (!owner?.email) continue;

      void this.sendReminderEmail({
        email: owner.email,
        name: owner.name,
        orgName: org.name,
        daysLeft: daysLeft as 7 | 3 | 1,
        scheduledFor: org.closureScheduledFor,
      });

      sent.push({ orgId: org.id, daysLeft: daysLeft as 7 | 3 | 1, ownerEmail: owner.email });
    }

    return sent;
  }

  private async sendGoodbyeEmail(args: {
    email: string;
    name: string | null;
    orgName: string;
  }): Promise<void> {
    try {
      const { sendAccountClosedEmail } = await import('@matproof/email');
      await sendAccountClosedEmail(args);
    } catch (err) {
      this.logger.error('[account-closure] goodbye email failed', {
        email: args.email,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  private async sendReminderEmail(args: {
    email: string;
    name: string | null;
    orgName: string;
    daysLeft: 7 | 3 | 1;
    scheduledFor: Date;
  }): Promise<void> {
    try {
      const { sendClosureReminderEmail } = await import('@matproof/email');
      const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? process.env.APP_URL ?? 'https://app.matproof.com';
      await sendClosureReminderEmail({
        email: args.email,
        name: args.name,
        organizationName: args.orgName,
        daysLeft: args.daysLeft,
        scheduledFor: args.scheduledFor,
        keepUrl: `${appUrl}/settings/billing/close`,
      });
    } catch (err) {
      this.logger.error('[account-closure] reminder email failed', {
        email: args.email,
        daysLeft: args.daysLeft,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
