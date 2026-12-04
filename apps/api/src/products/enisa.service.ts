import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { db } from '@matproof/db';
import { EnisaStage } from './dto/enisa-notification.dto';

const STAGE_ORDER: EnisaStage[] = [
  EnisaStage.early_warning,
  EnisaStage.notification,
  EnisaStage.final_report,
];

@Injectable()
export class EnisaService {
  private readonly logger = new Logger(EnisaService.name);

  async initiateNotification(vulnId: string, organizationId: string) {
    try {
      const vuln = await db.productVulnerability.findFirst({
        where: { id: vulnId, organizationId },
      });

      if (!vuln) {
        throw new NotFoundException(
          `Vulnerability ${vulnId} not found in organization ${organizationId}`,
        );
      }

      if (
        vuln.enisaStatus !== 'not_required' &&
        vuln.enisaStatus !== 'early_warning_pending'
      ) {
        throw new BadRequestException(
          `ENISA notification already initiated (current status: ${vuln.enisaStatus})`,
        );
      }

      const updated = await db.productVulnerability.update({
        where: { id: vulnId },
        data: { enisaStatus: 'early_warning_pending' },
      });

      this.logger.log(
        `Initiated ENISA notification for vulnerability ${vulnId}`,
      );
      return updated;
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      )
        throw error;
      this.logger.error(
        `Failed to initiate ENISA notification for ${vulnId}:`,
        error,
      );
      throw error;
    }
  }

  async advanceNotification(
    vulnId: string,
    organizationId: string,
    stage: EnisaStage,
  ) {
    try {
      const vuln = await db.productVulnerability.findFirst({
        where: { id: vulnId, organizationId },
      });

      if (!vuln) {
        throw new NotFoundException(
          `Vulnerability ${vulnId} not found in organization ${organizationId}`,
        );
      }

      // Validate stage transitions
      this.validateStageTransition(vuln.enisaStatus, stage);

      const now = new Date();
      const data: any = {};

      switch (stage) {
        case EnisaStage.early_warning:
          data.enisaStatus = 'early_warning_sent';
          data.enisaEarlyWarningAt = now;
          break;
        case EnisaStage.notification:
          data.enisaStatus = 'notification_sent';
          data.enisaNotificationAt = now;
          break;
        case EnisaStage.final_report:
          data.enisaStatus = 'final_report_sent';
          data.enisaFinalReportAt = now;
          data.reportedToEnisa = true;
          data.enisaReportedAt = now;
          break;
      }

      const updated = await db.productVulnerability.update({
        where: { id: vulnId },
        data,
      });

      this.logger.log(
        `Advanced ENISA notification to ${stage} for vulnerability ${vulnId}`,
      );
      return updated;
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      )
        throw error;
      this.logger.error(
        `Failed to advance ENISA notification for ${vulnId}:`,
        error,
      );
      throw error;
    }
  }

  async getTimeline(vulnId: string, organizationId: string) {
    try {
      const vuln = await db.productVulnerability.findFirst({
        where: { id: vulnId, organizationId },
      });

      if (!vuln) {
        throw new NotFoundException(
          `Vulnerability ${vulnId} not found in organization ${organizationId}`,
        );
      }

      const discoveredAt = vuln.discoveredAt || vuln.createdAt;
      const now = new Date();

      const earlyWarningDeadline = new Date(
        discoveredAt.getTime() + 24 * 60 * 60 * 1000,
      );
      const notificationDeadline = new Date(
        discoveredAt.getTime() + 72 * 60 * 60 * 1000,
      );
      const finalReportDeadline = new Date(
        discoveredAt.getTime() + 14 * 24 * 60 * 60 * 1000,
      );

      const earlyWarningComplete =
        vuln.enisaStatus === 'early_warning_sent' ||
        vuln.enisaStatus === 'notification_sent' ||
        vuln.enisaStatus === 'final_report_sent' ||
        vuln.enisaStatus === 'completed';

      const notificationComplete =
        vuln.enisaStatus === 'notification_sent' ||
        vuln.enisaStatus === 'final_report_sent' ||
        vuln.enisaStatus === 'completed';

      const finalReportComplete =
        vuln.enisaStatus === 'final_report_sent' ||
        vuln.enisaStatus === 'completed';

      return {
        vulnId: vuln.id,
        enisaStatus: vuln.enisaStatus,
        discoveredAt: discoveredAt.toISOString(),
        stages: [
          {
            stage: 'early_warning',
            label: 'Early Warning',
            deadline: earlyWarningDeadline.toISOString(),
            hoursFromDiscovery: 24,
            isOverdue: !earlyWarningComplete && now > earlyWarningDeadline,
            isComplete: earlyWarningComplete,
            completedAt: vuln.enisaEarlyWarningAt?.toISOString() || null,
          },
          {
            stage: 'notification',
            label: 'Vulnerability Notification',
            deadline: notificationDeadline.toISOString(),
            hoursFromDiscovery: 72,
            isOverdue: !notificationComplete && now > notificationDeadline,
            isComplete: notificationComplete,
            completedAt: vuln.enisaNotificationAt?.toISOString() || null,
          },
          {
            stage: 'final_report',
            label: 'Final Report',
            deadline: finalReportDeadline.toISOString(),
            hoursFromDiscovery: 336, // 14 days
            isOverdue: !finalReportComplete && now > finalReportDeadline,
            isComplete: finalReportComplete,
            completedAt: vuln.enisaFinalReportAt?.toISOString() || null,
          },
        ],
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to get ENISA timeline for ${vulnId}:`,
        error,
      );
      throw error;
    }
  }

  private validateStageTransition(
    currentStatus: string,
    targetStage: EnisaStage,
  ) {
    const validTransitions: Record<string, EnisaStage[]> = {
      not_required: [EnisaStage.early_warning],
      early_warning_pending: [EnisaStage.early_warning],
      early_warning_sent: [EnisaStage.notification],
      notification_pending: [EnisaStage.notification],
      notification_sent: [EnisaStage.final_report],
      final_report_pending: [EnisaStage.final_report],
      final_report_sent: [],
      completed: [],
    };

    const allowed = validTransitions[currentStatus] || [];

    if (!allowed.includes(targetStage)) {
      throw new BadRequestException(
        `Cannot advance to ${targetStage} from current status ${currentStatus}. ` +
          `Valid next stages: ${allowed.length > 0 ? allowed.join(', ') : 'none (already completed)'}`,
      );
    }
  }
}
