import { Injectable, Logger } from '@nestjs/common';
import { db, CorrectiveActionStatus } from '@matproof/db';

interface CAPAuditParams {
  capId: string;
  organizationId: string;
  userId: string;
  memberId: string;
}

@Injectable()
export class CAPAuditService {
  private readonly logger = new Logger(CAPAuditService.name);

  async logCAPCreated(
    params: CAPAuditParams & { findingId: string; title: string },
  ): Promise<void> {
    try {
      await db.auditLog.create({
        data: {
          organizationId: params.organizationId,
          userId: params.userId,
          memberId: params.memberId,
          entityType: 'corrective_action',
          entityId: params.capId,
          description: 'created this corrective action plan',
          data: {
            action: 'created',
            capId: params.capId,
            findingId: params.findingId,
            title: params.title,
          },
        },
      });
    } catch (error) {
      this.logger.error('Failed to log CAP creation:', error);
    }
  }

  async logCAPStatusChanged(
    params: CAPAuditParams & {
      previousStatus: CorrectiveActionStatus;
      newStatus: CorrectiveActionStatus;
    },
  ): Promise<void> {
    try {
      await db.auditLog.create({
        data: {
          organizationId: params.organizationId,
          userId: params.userId,
          memberId: params.memberId,
          entityType: 'corrective_action',
          entityId: params.capId,
          description: `changed status from ${params.previousStatus} to ${params.newStatus}`,
          data: {
            action: 'status_changed',
            capId: params.capId,
            previousStatus: params.previousStatus,
            newStatus: params.newStatus,
          },
        },
      });
    } catch (error) {
      this.logger.error('Failed to log CAP status change:', error);
    }
  }

  async logCAPVerified(
    params: CAPAuditParams & { verificationNote?: string },
  ): Promise<void> {
    try {
      await db.auditLog.create({
        data: {
          organizationId: params.organizationId,
          userId: params.userId,
          memberId: params.memberId,
          entityType: 'corrective_action',
          entityId: params.capId,
          description: 'verified this corrective action plan',
          data: {
            action: 'verified',
            capId: params.capId,
            verificationNote: params.verificationNote,
          },
        },
      });
    } catch (error) {
      this.logger.error('Failed to log CAP verification:', error);
    }
  }

  async logEvidenceLinked(
    params: CAPAuditParams & { entityType: string; entityId: string },
  ): Promise<void> {
    try {
      await db.auditLog.create({
        data: {
          organizationId: params.organizationId,
          userId: params.userId,
          memberId: params.memberId,
          entityType: 'corrective_action',
          entityId: params.capId,
          description: `linked ${params.entityType} evidence`,
          data: {
            action: 'evidence_linked',
            capId: params.capId,
            linkedEntityType: params.entityType,
            linkedEntityId: params.entityId,
          },
        },
      });
    } catch (error) {
      this.logger.error('Failed to log evidence link:', error);
    }
  }
}
