import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import {
  db,
  FindingScope,
  FindingStatus,
  FindingType,
  FindingSeverity,
} from '@matproof/db';
import { CreateFindingDto } from './dto/create-finding.dto';
import { UpdateFindingDto } from './dto/update-finding.dto';
import { FindingAuditService } from './finding-audit.service';
import { FindingNotifierService } from './finding-notifier.service';
import { toDbEvidenceFormType } from '../evidence-forms/evidence-form-type-map';
import type { EvidenceFormType } from '../evidence-forms/evidence-forms.definitions';

@Injectable()
export class FindingsService {
  private readonly logger = new Logger(FindingsService.name);

  constructor(
    private readonly findingAuditService: FindingAuditService,
    private readonly findingNotifierService: FindingNotifierService,
  ) {}

  /**
   * Get all findings for a specific task
   */
  async findByTaskId(organizationId: string, taskId: string) {
    // Verify task belongs to organization
    const task = await db.task.findFirst({
      where: { id: taskId, organizationId },
    });

    if (!task) {
      throw new NotFoundException(
        `Task with ID ${taskId} not found in organization`,
      );
    }

    const findings = await db.finding.findMany({
      where: { taskId, organizationId },
      include: {
        createdBy: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              },
            },
          },
        },
        template: {
          select: {
            id: true,
            category: true,
            title: true,
          },
        },
        task: {
          select: {
            id: true,
            title: true,
          },
        },
      },
      orderBy: [
        // Sort by status: open first, then ready_for_review, needs_revision, closed
        { status: 'asc' },
        { createdAt: 'desc' },
      ],
    });

    this.logger.log(`Retrieved ${findings.length} findings for task ${taskId}`);
    return findings;
  }

  /**
   * Get all findings for an organization
   */
  async findByOrganizationId(organizationId: string, status?: FindingStatus) {
    const findings = await db.finding.findMany({
      where: {
        organizationId,
        ...(status && { status }),
      },
      include: {
        createdBy: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              },
            },
          },
        },
        template: {
          select: {
            id: true,
            category: true,
            title: true,
          },
        },
        task: {
          select: {
            id: true,
            title: true,
          },
        },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });

    this.logger.log(
      `Retrieved ${findings.length} findings for organization ${organizationId}`,
    );
    return findings;
  }

  /**
   * Get findings linked to an evidence submission form type
   */
  async findByEvidenceFormType(organizationId: string, evidenceFormType: string) {
    const dbFormType = toDbEvidenceFormType(evidenceFormType as EvidenceFormType);
    if (!dbFormType) {
      return [];
    }
    const findings = await db.finding.findMany({
      where: {
        organizationId,
        evidenceSubmission: {
          formType: dbFormType,
        },
      },
      include: {
        createdBy: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              },
            },
          },
        },
        template: {
          select: {
            id: true,
            category: true,
            title: true,
          },
        },
        evidenceSubmission: {
          select: {
            id: true,
            formType: true,
          },
        },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });

    return findings;
  }

  /**
   * Get findings raised against a People-area scope (directory, devices, etc.)
   */
  async findByScope(organizationId: string, scope: FindingScope) {
    const findings = await db.finding.findMany({
      where: { organizationId, scope },
      include: {
        createdBy: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              },
            },
          },
        },
        template: {
          select: {
            id: true,
            category: true,
            title: true,
          },
        },
        task: {
          select: {
            id: true,
            title: true,
          },
        },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });

    this.logger.log(
      `Retrieved ${findings.length} findings for scope ${scope} in org ${organizationId}`,
    );
    return findings;
  }

  /**
   * Get a single finding by ID
   */
  async findById(organizationId: string, findingId: string) {
    const finding = await db.finding.findFirst({
      where: { id: findingId, organizationId },
      include: {
        createdBy: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              },
            },
          },
        },
        template: {
          select: {
            id: true,
            category: true,
            title: true,
          },
        },
        task: {
          select: {
            id: true,
            title: true,
          },
        },
      },
    });

    if (!finding) {
      throw new NotFoundException(
        `Finding with ID ${findingId} not found in organization`,
      );
    }

    return finding;
  }

  /**
   * Create a new finding (auditor or platform admin only)
   */
  async create(
    organizationId: string,
    memberId: string,
    userId: string,
    createDto: CreateFindingDto,
  ) {
    // Exactly one target: taskId XOR scope
    const hasTask = Boolean(createDto.taskId);
    const hasScope = Boolean(createDto.scope);
    if (!hasTask && !hasScope) {
      throw new BadRequestException(
        'One of taskId or scope is required',
      );
    }
    if (hasTask && hasScope) {
      throw new BadRequestException(
        'Provide only one target: taskId or scope',
      );
    }

    // Verify task belongs to organization (only when task-targeted)
    let task: { id: string; title: string } | null = null;
    if (createDto.taskId) {
      task = await db.task.findFirst({
        where: { id: createDto.taskId, organizationId },
        select: { id: true, title: true },
      });

      if (!task) {
        throw new NotFoundException(
          `Task with ID ${createDto.taskId} not found in organization`,
        );
      }
    }

    // Verify template exists if provided
    if (createDto.templateId) {
      const template = await db.findingTemplate.findUnique({
        where: { id: createDto.templateId },
      });

      if (!template) {
        throw new BadRequestException(
          `Finding template with ID ${createDto.templateId} not found`,
        );
      }
    }

    const finding = await db.finding.create({
      data: {
        taskId: createDto.taskId ?? null,
        scope: createDto.scope ?? null,
        type: createDto.type,
        severity: createDto.severity,
        findingClass: createDto.findingClass,
        content: createDto.content,
        templateId: createDto.templateId,
        dueDate: createDto.dueDate ? new Date(createDto.dueDate) : undefined,
        createdById: memberId,
        organizationId,
        status: FindingStatus.open,
      },
      include: {
        createdBy: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              },
            },
          },
        },
        template: {
          select: {
            id: true,
            category: true,
            title: true,
          },
        },
        task: {
          select: {
            id: true,
            title: true,
          },
        },
      },
    });

    // Log to audit trail
    await this.findingAuditService.logFindingCreated({
      findingId: finding.id,
      organizationId,
      userId,
      memberId,
      taskId: createDto.taskId ?? null,
      taskTitle: task?.title ?? null,
      findingScope: createDto.scope ?? null,
      content: createDto.content,
      type: createDto.type ?? FindingType.soc2,
    });

    // Send notifications (fire-and-forget)
    const actorName =
      finding.createdBy?.user?.name ||
      finding.createdBy?.user?.email ||
      'Someone';
    void this.findingNotifierService.notifyFindingCreated({
      organizationId,
      findingId: finding.id,
      taskId: createDto.taskId ?? null,
      taskTitle: task?.title ?? null,
      findingScope: createDto.scope ?? null,
      findingContent: createDto.content,
      findingType: createDto.type ?? FindingType.soc2,
      actorUserId: userId,
      actorName,
    });

    const target = task
      ? `task ${task.id}`
      : `scope ${createDto.scope}`;
    this.logger.log(`Created finding ${finding.id} for ${target}`);
    return finding;
  }

  /**
   * Update a finding with role-based status transition validation
   *
   * Status transition rules:
   * - ready_for_review: Only non-auditor admins/owners can set (clients signal to auditor)
   * - needs_revision, closed: Only auditor or platform admin
   */
  async update(
    organizationId: string,
    findingId: string,
    updateDto: UpdateFindingDto,
    userRoles: string[],
    isPlatformAdmin: boolean,
    userId: string,
    memberId: string,
  ) {
    // Verify finding exists and get current state for audit
    const finding = await this.findById(organizationId, findingId);
    const previousStatus = finding.status as FindingStatus;
    const previousType = finding.type as FindingType;
    const previousContent = finding.content;
    const previousSeverity = finding.severity as FindingSeverity;

    // Validate status transition permissions
    if (updateDto.status) {
      const isAuditor = userRoles.includes('auditor');
      const canSetRestrictedStatus = isPlatformAdmin || isAuditor;

      // needs_revision and closed can only be set by auditor or platform admin
      if (
        (updateDto.status === FindingStatus.needs_revision ||
          updateDto.status === FindingStatus.closed) &&
        !canSetRestrictedStatus
      ) {
        throw new ForbiddenException(
          `Only auditors or platform admins can set status to '${updateDto.status}'`,
        );
      }

      // ready_for_review can only be set by non-auditor admins/owners (client signals to auditor)
      if (
        updateDto.status === FindingStatus.ready_for_review &&
        isAuditor &&
        !isPlatformAdmin
      ) {
        throw new ForbiddenException(
          `Auditors cannot set status to 'ready_for_review'. This status is for clients to signal readiness.`,
        );
      }
    }

    // Handle revisionNote logic:
    // - Set revisionNote when status is needs_revision and a note is provided
    // - Clear revisionNote when status changes to anything other than needs_revision
    let revisionNoteUpdate: { revisionNote?: string | null } = {};
    if (updateDto.status === FindingStatus.needs_revision) {
      // Set revision note if provided (can be null to clear)
      if (updateDto.revisionNote !== undefined) {
        revisionNoteUpdate = { revisionNote: updateDto.revisionNote || null };
      }
    } else if (updateDto.status !== undefined) {
      // Clear revision note when moving to a different status
      revisionNoteUpdate = { revisionNote: null };
    }

    // Handle closedAt/closedById when status changes to closed
    let closedFields: { closedAt?: Date; closedById?: string } = {};
    if (
      updateDto.status === FindingStatus.closed &&
      previousStatus !== FindingStatus.closed
    ) {
      closedFields = { closedAt: new Date(), closedById: memberId };
    } else if (
      updateDto.status !== undefined &&
      updateDto.status !== FindingStatus.closed &&
      previousStatus === FindingStatus.closed
    ) {
      // Re-opening: clear closed fields
      closedFields = { closedAt: null as unknown as Date, closedById: null as unknown as string };
    }

    const updatedFinding = await db.finding.update({
      where: { id: findingId },
      data: {
        ...(updateDto.status !== undefined && { status: updateDto.status }),
        ...(updateDto.type !== undefined && { type: updateDto.type }),
        ...(updateDto.severity !== undefined && { severity: updateDto.severity }),
        ...(updateDto.findingClass !== undefined && { findingClass: updateDto.findingClass }),
        ...(updateDto.content !== undefined && { content: updateDto.content }),
        ...(updateDto.dueDate !== undefined && {
          dueDate: updateDto.dueDate ? new Date(updateDto.dueDate) : null,
        }),
        ...revisionNoteUpdate,
        ...closedFields,
      },
      include: {
        createdBy: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              },
            },
          },
        },
        template: {
          select: {
            id: true,
            category: true,
            title: true,
          },
        },
        task: {
          select: {
            id: true,
            title: true,
          },
        },
      },
    });

    // Log changes to audit trail
    const auditParams = {
      findingId,
      organizationId,
      userId,
      memberId,
    };

    if (updateDto.status && updateDto.status !== previousStatus) {
      await this.findingAuditService.logFindingStatusChanged({
        ...auditParams,
        previousStatus,
        newStatus: updateDto.status,
      });
    }

    if (updateDto.type && updateDto.type !== previousType) {
      await this.findingAuditService.logFindingTypeChanged({
        ...auditParams,
        previousType,
        newType: updateDto.type,
      });
    }

    if (updateDto.severity && updateDto.severity !== previousSeverity) {
      await this.findingAuditService.logFindingSeverityChanged({
        ...auditParams,
        previousSeverity,
        newSeverity: updateDto.severity,
      });
    }

    if (updateDto.content && updateDto.content !== previousContent) {
      await this.findingAuditService.logFindingContentUpdated({
        ...auditParams,
        previousContent,
        newContent: updateDto.content,
      });
    }

    // Send status change notifications (fire-and-forget)
    if (updateDto.status && updateDto.status !== previousStatus) {
      this.logger.log(
        `Status changed for finding ${findingId}: ${previousStatus} → ${updateDto.status}. Triggering notification.`,
      );

      const actorUser = await db.user.findUnique({
        where: { id: userId },
        select: { name: true, email: true },
      });
      const actorName = actorUser?.name || actorUser?.email || 'Someone';

      const notificationParams = {
        organizationId,
        findingId,
        taskId: finding.taskId,
        taskTitle: finding.task?.title ?? null,
        findingScope: finding.scope ?? null,
        findingContent: updatedFinding.content,
        findingType: updatedFinding.type as FindingType,
        actorUserId: userId,
        actorName,
      };

      switch (updateDto.status) {
        case FindingStatus.ready_for_review:
          this.logger.log(
            `Triggering 'ready_for_review' notification for finding ${findingId}`,
          );
          void this.findingNotifierService.notifyReadyForReview({
            ...notificationParams,
            findingCreatorMemberId: finding.createdById,
          });
          break;
        case FindingStatus.needs_revision:
          this.logger.log(
            `Triggering 'needs_revision' notification for finding ${findingId}`,
          );
          void this.findingNotifierService.notifyNeedsRevision(
            notificationParams,
          );
          break;
        case FindingStatus.closed:
          this.logger.log(
            `Triggering 'closed' notification for finding ${findingId}`,
          );
          void this.findingNotifierService.notifyFindingClosed(
            notificationParams,
          );
          break;
        case FindingStatus.open:
          this.logger.log(
            `Status changed to 'open' for finding ${findingId}. No notification sent.`,
          );
          break;
        default:
          this.logger.warn(
            `Unknown status ${updateDto.status} for finding ${findingId}. No notification sent.`,
          );
      }
    } else if (updateDto.status && updateDto.status === previousStatus) {
      this.logger.log(
        `Status unchanged for finding ${findingId}: ${previousStatus}. Skipping notification.`,
      );
    }

    this.logger.log(
      `Updated finding ${findingId}: status=${updatedFinding.status}`,
    );
    return updatedFinding;
  }

  /**
   * Delete a finding (auditor or platform admin only)
   */
  async delete(
    organizationId: string,
    findingId: string,
    userId: string,
    memberId: string,
  ) {
    // Verify finding exists and get details for audit
    const finding = await this.findById(organizationId, findingId);

    await db.finding.delete({
      where: { id: findingId },
    });

    // Log to audit trail
    await this.findingAuditService.logFindingDeleted({
      findingId,
      organizationId,
      userId,
      memberId,
      taskId: finding.taskId ?? '',
      taskTitle: finding.task?.title ?? '',
      findingScope: finding.scope ?? null,
      content: finding.content,
    });

    this.logger.log(
      `Deleted finding ${findingId} (task=${finding.taskId ?? '-'} scope=${finding.scope ?? '-'})`,
    );
    return {
      message: 'Finding deleted successfully',
      deletedFinding: {
        id: finding.id,
        taskId: finding.taskId,
      },
    };
  }

  /**
   * Get organization-wide finding statistics
   */
  async getOrganizationStats(organizationId: string) {
    const findings = await db.finding.findMany({
      where: { organizationId },
      select: {
        id: true,
        status: true,
        severity: true,
        dueDate: true,
        closedAt: true,
        createdAt: true,
      },
    });

    const now = new Date();

    // Severity counts
    const severityCounts = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      informational: 0,
    };

    // Status counts
    const statusCounts = {
      open: 0,
      ready_for_review: 0,
      needs_revision: 0,
      closed: 0,
    };

    let overdueCount = 0;
    let totalResolutionMs = 0;
    let closedCount = 0;

    for (const finding of findings) {
      // Severity
      const sev = finding.severity as keyof typeof severityCounts;
      if (sev in severityCounts) severityCounts[sev]++;

      // Status
      const stat = finding.status as keyof typeof statusCounts;
      if (stat in statusCounts) statusCounts[stat]++;

      // Overdue (has dueDate, not closed, past due)
      if (
        finding.dueDate &&
        finding.status !== FindingStatus.closed &&
        new Date(finding.dueDate) < now
      ) {
        overdueCount++;
      }

      // Average resolution time
      if (finding.closedAt) {
        totalResolutionMs +=
          new Date(finding.closedAt).getTime() -
          new Date(finding.createdAt).getTime();
        closedCount++;
      }
    }

    const avgResolutionDays =
      closedCount > 0
        ? Math.round(totalResolutionMs / closedCount / (1000 * 60 * 60 * 24))
        : null;

    return {
      total: findings.length,
      severityCounts,
      statusCounts,
      overdueCount,
      avgResolutionDays,
    };
  }

  /**
   * Get activity history for a finding
   */
  async getActivity(organizationId: string, findingId: string) {
    // Verify finding exists
    await this.findById(organizationId, findingId);

    return this.findingAuditService.getFindingActivity(
      findingId,
      organizationId,
    );
  }
}
