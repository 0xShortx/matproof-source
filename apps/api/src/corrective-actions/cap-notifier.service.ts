import { Injectable, Logger } from '@nestjs/common';
import { db, CorrectiveActionStatus } from '@matproof/db';
import { NovuService } from '../notifications/novu.service';

const CAP_WORKFLOW_ID = 'cap-notification';

@Injectable()
export class CAPNotifierService {
  private readonly logger = new Logger(CAPNotifierService.name);

  constructor(private readonly novuService: NovuService) {}

  async notifyCAPCreated(params: {
    organizationId: string;
    capId: string;
    findingId: string;
    title: string;
    assigneeId?: string;
    actorUserId: string;
    actorName: string;
  }): Promise<void> {
    if (!params.assigneeId) return;

    try {
      const assignee = await db.member.findUnique({
        where: { id: params.assigneeId },
        select: { user: { select: { id: true, email: true, name: true } } },
      });

      if (!assignee?.user || assignee.user.id === params.actorUserId) return;

      await this.novuService.trigger({
        workflowId: CAP_WORKFLOW_ID,
        subscriberId: `${assignee.user.id}-${params.organizationId}`,
        email: assignee.user.email,
        payload: {
          action: 'created',
          heading: 'New Corrective Action Plan',
          message: `${params.actorName} assigned you a corrective action plan: "${params.title}"`,
          capId: params.capId,
          organizationId: params.organizationId,
        },
      });
    } catch (error) {
      this.logger.error('Failed to send CAP creation notification:', error);
    }
  }

  async notifyCAPStatusChanged(params: {
    organizationId: string;
    capId: string;
    title: string;
    newStatus: CorrectiveActionStatus;
    actorUserId: string;
    actorName: string;
  }): Promise<void> {
    try {
      // Notify org admins
      const admins = await db.member.findMany({
        where: {
          organizationId: params.organizationId,
          deactivated: false,
          role: { contains: 'admin' },
        },
        select: { user: { select: { id: true, email: true, name: true } } },
      });

      for (const admin of admins) {
        if (admin.user.id === params.actorUserId) continue;
        await this.novuService.trigger({
          workflowId: CAP_WORKFLOW_ID,
          subscriberId: `${admin.user.id}-${params.organizationId}`,
          email: admin.user.email,
          payload: {
            action: 'status_changed',
            heading: 'CAP Status Updated',
            message: `${params.actorName} changed CAP "${params.title}" to ${params.newStatus}`,
            capId: params.capId,
            organizationId: params.organizationId,
          },
        });
      }
    } catch (error) {
      this.logger.error('Failed to send CAP status notification:', error);
    }
  }
}
