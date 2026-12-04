import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { db, CorrectiveActionStatus } from '@matproof/db';
import { CreateCAPDto } from './dto/create-cap.dto';
import { UpdateCAPDto } from './dto/update-cap.dto';
import { LinkEvidenceDto } from './dto/link-evidence.dto';
import { CAPAuditService } from './cap-audit.service';
import { CAPNotifierService } from './cap-notifier.service';

const capInclude = {
  finding: { select: { id: true, content: true, status: true, severity: true } },
  assignee: {
    include: {
      user: { select: { id: true, name: true, email: true, image: true } },
    },
  },
  createdBy: {
    include: {
      user: { select: { id: true, name: true, email: true, image: true } },
    },
  },
  verifiedBy: {
    include: {
      user: { select: { id: true, name: true, email: true, image: true } },
    },
  },
  evidenceLinks: true,
} as const;

@Injectable()
export class CorrectiveActionsService {
  private readonly logger = new Logger(CorrectiveActionsService.name);

  constructor(
    private readonly capAuditService: CAPAuditService,
    private readonly capNotifierService: CAPNotifierService,
  ) {}

  async findByFindingId(organizationId: string, findingId: string) {
    return db.correctiveAction.findMany({
      where: { findingId, organizationId },
      include: capInclude,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async findByOrganizationId(organizationId: string, status?: CorrectiveActionStatus) {
    return db.correctiveAction.findMany({
      where: { organizationId, ...(status && { status }) },
      include: capInclude,
      orderBy: [{ priority: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async findById(organizationId: string, capId: string) {
    const cap = await db.correctiveAction.findFirst({
      where: { id: capId, organizationId },
      include: capInclude,
    });

    if (!cap) {
      throw new NotFoundException(`Corrective action ${capId} not found`);
    }

    return cap;
  }

  async create(
    organizationId: string,
    memberId: string,
    userId: string,
    createDto: CreateCAPDto,
  ) {
    // Verify finding belongs to org
    const finding = await db.finding.findFirst({
      where: { id: createDto.findingId, organizationId },
    });
    if (!finding) {
      throw new NotFoundException(`Finding ${createDto.findingId} not found`);
    }

    // Verify assignee if provided
    if (createDto.assigneeId) {
      const assignee = await db.member.findFirst({
        where: { id: createDto.assigneeId, organizationId, deactivated: false },
      });
      if (!assignee) {
        throw new BadRequestException(`Assignee ${createDto.assigneeId} not found`);
      }
    }

    const cap = await db.correctiveAction.create({
      data: {
        title: createDto.title,
        description: createDto.description,
        priority: createDto.priority,
        rootCause: createDto.rootCause,
        plannedAction: createDto.plannedAction,
        dueDate: createDto.dueDate ? new Date(createDto.dueDate) : undefined,
        findingId: createDto.findingId,
        assigneeId: createDto.assigneeId,
        createdById: memberId,
        organizationId,
      },
      include: capInclude,
    });

    // Audit + notify
    await this.capAuditService.logCAPCreated({
      capId: cap.id,
      organizationId,
      userId,
      memberId,
      findingId: createDto.findingId,
      title: createDto.title,
    });

    const actorName = cap.createdBy?.user?.name || cap.createdBy?.user?.email || 'Someone';
    void this.capNotifierService.notifyCAPCreated({
      organizationId,
      capId: cap.id,
      findingId: createDto.findingId,
      title: createDto.title,
      assigneeId: createDto.assigneeId,
      actorUserId: userId,
      actorName,
    });

    this.logger.log(`Created CAP ${cap.id} for finding ${createDto.findingId}`);
    return cap;
  }

  async update(
    organizationId: string,
    capId: string,
    updateDto: UpdateCAPDto,
    userId: string,
    memberId: string,
  ) {
    const cap = await this.findById(organizationId, capId);
    const previousStatus = cap.status as CorrectiveActionStatus;

    // Handle completedAt when status changes
    let completedAt: Date | null | undefined;
    if (
      updateDto.status === CorrectiveActionStatus.closed &&
      previousStatus !== CorrectiveActionStatus.closed
    ) {
      completedAt = new Date();
    } else if (
      updateDto.status &&
      updateDto.status !== CorrectiveActionStatus.closed &&
      previousStatus === CorrectiveActionStatus.closed
    ) {
      completedAt = null;
    }

    const updated = await db.correctiveAction.update({
      where: { id: capId },
      data: {
        ...(updateDto.title !== undefined && { title: updateDto.title }),
        ...(updateDto.description !== undefined && { description: updateDto.description }),
        ...(updateDto.status !== undefined && { status: updateDto.status }),
        ...(updateDto.priority !== undefined && { priority: updateDto.priority }),
        ...(updateDto.rootCause !== undefined && { rootCause: updateDto.rootCause }),
        ...(updateDto.plannedAction !== undefined && { plannedAction: updateDto.plannedAction }),
        ...(updateDto.dueDate !== undefined && {
          dueDate: updateDto.dueDate ? new Date(updateDto.dueDate) : null,
        }),
        ...(updateDto.assigneeId !== undefined && {
          assigneeId: updateDto.assigneeId || null,
        }),
        ...(completedAt !== undefined && { completedAt }),
      },
      include: capInclude,
    });

    // Audit status change
    if (updateDto.status && updateDto.status !== previousStatus) {
      await this.capAuditService.logCAPStatusChanged({
        capId,
        organizationId,
        userId,
        memberId,
        previousStatus,
        newStatus: updateDto.status,
      });

      const actorUser = await db.user.findUnique({
        where: { id: userId },
        select: { name: true, email: true },
      });
      void this.capNotifierService.notifyCAPStatusChanged({
        organizationId,
        capId,
        title: updated.title,
        newStatus: updateDto.status,
        actorUserId: userId,
        actorName: actorUser?.name || actorUser?.email || 'Someone',
      });
    }

    return updated;
  }

  async verify(
    organizationId: string,
    capId: string,
    verificationNote: string | undefined,
    userId: string,
    memberId: string,
  ) {
    const cap = await this.findById(organizationId, capId);

    if (
      cap.status !== CorrectiveActionStatus.pending_verification
    ) {
      throw new BadRequestException(
        'CAP must be in pending_verification status to verify',
      );
    }

    const updated = await db.correctiveAction.update({
      where: { id: capId },
      data: {
        status: CorrectiveActionStatus.verified,
        verifiedAt: new Date(),
        verifiedById: memberId,
        verificationNote: verificationNote || null,
      },
      include: capInclude,
    });

    await this.capAuditService.logCAPVerified({
      capId,
      organizationId,
      userId,
      memberId,
      verificationNote,
    });

    return updated;
  }

  async linkEvidence(
    organizationId: string,
    capId: string,
    linkDto: LinkEvidenceDto,
    userId: string,
    memberId: string,
  ) {
    await this.findById(organizationId, capId);

    const link = await db.cAPEvidenceLink.create({
      data: {
        correctiveActionId: capId,
        entityType: linkDto.entityType,
        entityId: linkDto.entityId,
        note: linkDto.note,
      },
    });

    await this.capAuditService.logEvidenceLinked({
      capId,
      organizationId,
      userId,
      memberId,
      entityType: linkDto.entityType,
      entityId: linkDto.entityId,
    });

    return link;
  }

  async unlinkEvidence(organizationId: string, capId: string, linkId: string) {
    await this.findById(organizationId, capId);

    await db.cAPEvidenceLink.delete({ where: { id: linkId } });

    return { message: 'Evidence unlinked successfully' };
  }

  async delete(
    organizationId: string,
    capId: string,
  ) {
    await this.findById(organizationId, capId);
    await db.correctiveAction.delete({ where: { id: capId } });
    return { message: 'Corrective action deleted successfully' };
  }
}
