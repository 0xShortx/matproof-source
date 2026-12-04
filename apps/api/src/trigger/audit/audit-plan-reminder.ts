import { db } from '@matproof/db';
import { logger, schedules } from '@trigger.dev/sdk';

/**
 * Daily scheduled task that sends reminders for:
 * - Audit plans with upcoming fieldwork start dates (3 days before)
 * - Audit plans with overdue fieldwork end dates
 * - Audit plans approaching their end dates
 */
export const auditPlanReminderSchedule = schedules.task({
  id: 'audit-plan-reminder',
  cron: '0 8 * * 1-5', // Weekdays at 8:00 AM UTC
  maxDuration: 1000 * 60 * 10, // 10 minutes
  run: async (payload) => {
    logger.info('Starting audit plan reminder check', {
      scheduledAt: payload.timestamp,
    });

    const now = new Date();
    const threeDaysFromNow = new Date(now);
    threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);
    const sevenDaysFromNow = new Date(now);
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

    const planInclude = {
      auditProgram: {
        include: {
          organization: { select: { id: true, name: true } },
          leadAuditor: {
            include: { user: { select: { email: true, name: true } } },
          },
        },
      },
      createdBy: {
        include: { user: { select: { email: true, name: true } } },
      },
    };

    // Find plans with upcoming fieldwork start (within 3 days)
    const upcomingFieldwork: any[] = await db.auditPlan.findMany({
      where: {
        fieldworkStart: { gte: now, lte: threeDaysFromNow },
        status: { in: ['draft', 'planning'] },
      },
      include: planInclude,
    });

    logger.info(`Found ${upcomingFieldwork.length} plans with upcoming fieldwork`);

    // Find plans with overdue fieldwork (fieldwork end date passed, not completed)
    const overdueFieldwork: any[] = await db.auditPlan.findMany({
      where: {
        fieldworkEnd: { lt: now },
        status: 'fieldwork',
      },
      include: planInclude,
    });

    logger.info(`Found ${overdueFieldwork.length} plans with overdue fieldwork`);

    // Find plans approaching end date (within 7 days)
    const approachingDeadline: any[] = await db.auditPlan.findMany({
      where: {
        endDate: { gte: now, lte: sevenDaysFromNow },
        status: { notIn: ['completed', 'cancelled'] },
      },
      include: planInclude,
    });

    logger.info(`Found ${approachingDeadline.length} plans approaching deadline`);

    const reminders: Array<{
      type: string;
      planId: string;
      planName: string;
      organizationId: string;
    }> = [];

    const createReminderLog = async (plan: any, description: string) => {
      const userId =
        plan.auditProgram.leadAuditor?.userId ??
        plan.createdBy.userId;

      await db.auditLog.create({
        data: {
          organizationId: plan.auditProgram.organizationId,
          userId,
          entityType: 'audit_plan',
          entityId: plan.id,
          description,
          data: { type: 'system_reminder' },
        },
      });
    };

    for (const plan of upcomingFieldwork) {
      reminders.push({
        type: 'fieldwork_starting_soon',
        planId: plan.id,
        planName: plan.name,
        organizationId: plan.auditProgram.organizationId,
      });

      await createReminderLog(
        plan,
        `Reminder: Fieldwork for "${plan.name}" starts on ${plan.fieldworkStart?.toISOString().split('T')[0]}`,
      );
    }

    for (const plan of overdueFieldwork) {
      reminders.push({
        type: 'fieldwork_overdue',
        planId: plan.id,
        planName: plan.name,
        organizationId: plan.auditProgram.organizationId,
      });

      await createReminderLog(
        plan,
        `Warning: Fieldwork for "${plan.name}" is overdue (ended ${plan.fieldworkEnd?.toISOString().split('T')[0]})`,
      );
    }

    for (const plan of approachingDeadline) {
      reminders.push({
        type: 'deadline_approaching',
        planId: plan.id,
        planName: plan.name,
        organizationId: plan.auditProgram.organizationId,
      });

      await createReminderLog(
        plan,
        `Reminder: Audit plan "${plan.name}" deadline is approaching (${plan.endDate?.toISOString().split('T')[0]})`,
      );
    }

    logger.info(`Sent ${reminders.length} total reminders`, { reminders });

    return {
      success: true,
      reminders: reminders.length,
      upcomingFieldwork: upcomingFieldwork.length,
      overdueFieldwork: overdueFieldwork.length,
      approachingDeadline: approachingDeadline.length,
    };
  },
});
