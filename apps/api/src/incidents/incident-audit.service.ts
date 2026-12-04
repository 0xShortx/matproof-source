import { Injectable, Logger } from '@nestjs/common';
import { db, ICTIncidentStatus, ICTIncidentSeverity } from '@matproof/db';

export interface IncidentAuditParams {
  incidentId: string;
  organizationId: string;
  userId: string;
  memberId: string;
}

@Injectable()
export class IncidentAuditService {
  private readonly logger = new Logger(IncidentAuditService.name);

  async logIncidentCreated(
    params: IncidentAuditParams & {
      title: string;
      severity: ICTIncidentSeverity;
    },
  ): Promise<void> {
    try {
      await db.auditLog.create({
        data: {
          organizationId: params.organizationId,
          userId: params.userId,
          memberId: params.memberId,
          entityType: 'ict_incident',
          entityId: params.incidentId,
          description: 'reported this incident',
          data: {
            action: 'created',
            incidentId: params.incidentId,
            title: params.title,
            severity: params.severity,
          },
        },
      });
    } catch (error) {
      this.logger.error('Failed to log incident creation:', error);
    }
  }

  async logIncidentStatusChanged(
    params: IncidentAuditParams & {
      previousStatus: ICTIncidentStatus;
      newStatus: ICTIncidentStatus;
    },
  ): Promise<void> {
    try {
      await db.auditLog.create({
        data: {
          organizationId: params.organizationId,
          userId: params.userId,
          memberId: params.memberId,
          entityType: 'ict_incident',
          entityId: params.incidentId,
          description: `changed status from ${params.previousStatus} to ${params.newStatus}`,
          data: {
            action: 'status_changed',
            incidentId: params.incidentId,
            previousStatus: params.previousStatus,
            newStatus: params.newStatus,
          },
        },
      });
    } catch (error) {
      this.logger.error('Failed to log incident status change:', error);
    }
  }

  async logIncidentClassified(
    params: IncidentAuditParams & { severity: ICTIncidentSeverity },
  ): Promise<void> {
    try {
      await db.auditLog.create({
        data: {
          organizationId: params.organizationId,
          userId: params.userId,
          memberId: params.memberId,
          entityType: 'ict_incident',
          entityId: params.incidentId,
          description: 'classified this incident as major (BaFin reporting required)',
          data: {
            action: 'classified_major',
            incidentId: params.incidentId,
            severity: params.severity,
          },
        },
      });
    } catch (error) {
      this.logger.error('Failed to log incident classification:', error);
    }
  }

  async logBaFinReportGenerated(
    params: IncidentAuditParams & { reportType: string },
  ): Promise<void> {
    try {
      await db.auditLog.create({
        data: {
          organizationId: params.organizationId,
          userId: params.userId,
          memberId: params.memberId,
          entityType: 'ict_incident',
          entityId: params.incidentId,
          description: `generated ${params.reportType} BaFin report`,
          data: {
            action: 'bafin_report_generated',
            incidentId: params.incidentId,
            reportType: params.reportType,
          },
        },
      });
    } catch (error) {
      this.logger.error('Failed to log BaFin report generation:', error);
    }
  }

  async logIncidentDeleted(
    params: IncidentAuditParams & { title: string },
  ): Promise<void> {
    try {
      await db.auditLog.create({
        data: {
          organizationId: params.organizationId,
          userId: params.userId,
          memberId: params.memberId,
          entityType: 'ict_incident',
          entityId: params.incidentId,
          description: 'deleted this incident',
          data: {
            action: 'deleted',
            incidentId: params.incidentId,
            title: params.title,
          },
        },
      });
    } catch (error) {
      this.logger.error('Failed to log incident deletion:', error);
    }
  }

  async getIncidentActivity(incidentId: string, organizationId: string) {
    try {
      return await db.auditLog.findMany({
        where: {
          organizationId,
          entityType: 'ict_incident',
          entityId: incidentId,
        },
        include: {
          user: {
            select: { id: true, name: true, email: true, image: true },
          },
        },
        orderBy: { timestamp: 'desc' },
      });
    } catch (error) {
      this.logger.error('Failed to fetch incident activity:', error);
      return [];
    }
  }
}
