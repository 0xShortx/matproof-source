import { db } from '@matproof/db';
import { sendWeeklyTaskDigestEmail } from '@matproof/email';
import type { SupportedLocale } from '@matproof/email/translations';
import { Redis } from '@upstash/redis';
import { logger, schedules } from '@trigger.dev/sdk';

// Redis client for deduplication — reuses the same Upstash instance as assistant chat.
const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

const SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60;

function getISOWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

async function wasDigestSent(orgId: string, memberId: string, weekNumber: number): Promise<boolean> {
  if (!redis) return false;
  const key = `weekly-digest-sent:${orgId}:${memberId}:${weekNumber}`;
  const val = await redis.get(key);
  return val !== null;
}

async function markDigestSent(orgId: string, memberId: string, weekNumber: number): Promise<void> {
  if (!redis) return;
  const key = `weekly-digest-sent:${orgId}:${memberId}:${weekNumber}`;
  await redis.set(key, '1', { ex: SEVEN_DAYS_SECONDS });
}

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://app.matproof.com';

/**
 * Weekly scheduled task that sends a digest of pending tasks to all org members.
 *
 * Runs every Monday at 9:00 AM UTC.
 * - Queries all orgs with onboardingCompleted + hasAccess
 * - Finds pending tasks (todo / in_progress) per org
 * - Skips orgs with 0 pending tasks
 * - Sends one digest email per member with the task list
 * - Deduplication via Upstash Redis (one digest per org+member+week)
 */
export const weeklyTaskDigestSchedule = schedules.task({
  id: 'weekly-task-digest-schedule',
  cron: '0 9 * * 1', // Mondays at 9:00 AM UTC
  maxDuration: 1000 * 60 * 15, // 15 minutes
  run: async (payload) => {
    logger.info('Weekly task digest schedule started', { scheduledAt: payload.timestamp });

    const weekNumber = getISOWeekNumber(new Date());
    let sent = 0;
    let skipped = 0;

    const orgs = await db.organization.findMany({
      where: {
        onboardingCompleted: true,
        hasAccess: true,
        isDemo: false,
      },
      select: {
        id: true,
        name: true,
        locale: true,
        tasks: {
          where: {
            status: { in: ['todo', 'in_progress'] },
          },
          select: {
            id: true,
            title: true,
          },
        },
        members: {
          select: {
            id: true,
            user: { select: { name: true, email: true } },
          },
        },
      },
    });

    for (const org of orgs) {
      // Skip orgs with no pending tasks
      if (org.tasks.length === 0) {
        skipped++;
        continue;
      }

      for (const member of org.members) {
        const email = member.user?.email;
        if (!email) {
          skipped++;
          continue;
        }

        if (await wasDigestSent(org.id, member.id, weekNumber)) {
          skipped++;
          continue;
        }

        const result = await sendWeeklyTaskDigestEmail({
          email,
          userName: member.user?.name?.split(' ')[0] || 'there',
          organizationName: org.name,
          organizationId: org.id,
          tasks: org.tasks,
          locale: (org.locale as SupportedLocale) ?? 'en',
        });

        if (result.success) {
          await markDigestSent(org.id, member.id, weekNumber);
          sent++;
          logger.info('Weekly digest sent', { orgId: org.id, memberId: member.id });
        }
      }
    }

    logger.info('Weekly task digest schedule complete', { sent, skipped });
    return { success: true, sent, skipped };
  },
});
