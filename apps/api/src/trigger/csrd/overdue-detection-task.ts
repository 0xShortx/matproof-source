import { db, CsrdQuestionnaireStatus, EsgEventType } from '@matproof/db';
import { logger, task } from '@trigger.dev/sdk';

/**
 * Daily overdue detection for CSRD supplier questionnaires.
 * Runs at 06:00 UTC every day.
 *
 * Marks questionnaires as `overdue` when:
 *   - dueDate is in the past
 *   - status is `sent` or `in_progress` (not yet submitted)
 *
 * Required for CSRD Art. 19a / ESRS 1 §86 — organisations must track
 * non-responsive suppliers and document follow-up actions.
 */
export const overdueDetectionTask = task({
  id: 'csrd-overdue-detection',
  // Trigger externally via Hetzner cron (daily 06:00 UTC) or API call
  maxDuration: 10 * 60, // 10 minutes max
  run: async () => {
    logger.info('CSRD overdue detection started');

    const now = new Date();

    // Find all questionnaires that are past their due date but not yet submitted
    const overdueQuestionnaires = await db.csrdVendorQuestionnaire.findMany({
      where: {
        dueDate: { lt: now },
        status: {
          in: [CsrdQuestionnaireStatus.sent, CsrdQuestionnaireStatus.in_progress],
        },
      },
      select: {
        id: true,
        vendorEsgProfileId: true,
        questionnaireType: true,
        reportingYear: true,
        dueDate: true,
        sentToEmail: true,
        vendorEsgProfile: {
          select: { vendorId: true },
        },
      },
    });

    if (overdueQuestionnaires.length === 0) {
      logger.info('No overdue questionnaires found');
      return { marked: 0 };
    }

    logger.info(`Marking ${overdueQuestionnaires.length} questionnaires as overdue`);

    // Bulk update to overdue status
    await db.csrdVendorQuestionnaire.updateMany({
      where: {
        id: { in: overdueQuestionnaires.map((q) => q.id) },
      },
      data: {
        status: CsrdQuestionnaireStatus.overdue,
      },
    });

    // Write an audit log entry for each overdue questionnaire
    const logEntries = overdueQuestionnaires.map((q) => ({
      vendorId: q.vendorEsgProfile.vendorId,
      eventType: EsgEventType.questionnaire_sent, // Re-use closest available event type
      summary: `Questionnaire ${q.questionnaireType} (FY${q.reportingYear}) marked overdue — due date ${q.dueDate?.toISOString().substring(0, 10)} has passed`,
      data: {
        questionnaireId: q.id,
        questionnaireType: q.questionnaireType,
        reportingYear: q.reportingYear,
        dueDate: q.dueDate,
        sentToEmail: q.sentToEmail,
        markedOverdueAt: now.toISOString(),
      } as object,
      source: 'scheduled_job',
    }));

    await db.esgMonitoringLog.createMany({ data: logEntries });

    logger.info(`Marked ${overdueQuestionnaires.length} questionnaires as overdue`, {
      ids: overdueQuestionnaires.map((q) => q.id),
    });

    return {
      marked: overdueQuestionnaires.length,
      questionnaireIds: overdueQuestionnaires.map((q) => q.id),
    };
  },
});
