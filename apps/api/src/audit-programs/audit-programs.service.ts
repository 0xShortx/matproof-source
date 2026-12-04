import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { db, AuditPlanStatus } from '@matproof/db';
import { CreateAuditProgramDto } from './dto/create-audit-program.dto';
import { UpdateAuditProgramDto } from './dto/update-audit-program.dto';
import { CreateAuditPlanDto } from './dto/create-audit-plan.dto';
import { UpdateAuditPlanDto } from './dto/update-audit-plan.dto';
import { CreateWorkpaperDto } from './dto/create-workpaper.dto';
import { UpdateWorkpaperDto } from './dto/update-workpaper.dto';

const programInclude = {
  leadAuditor: {
    include: { user: { select: { id: true, name: true, email: true, image: true } } },
  },
  createdBy: {
    include: { user: { select: { id: true, name: true, email: true, image: true } } },
  },
  framework: { select: { id: true, name: true, version: true } },
  plans: {
    select: { id: true, name: true, status: true, startDate: true, endDate: true },
    orderBy: { createdAt: 'desc' as const },
  },
} as const;

const planInclude = {
  createdBy: {
    include: { user: { select: { id: true, name: true, email: true, image: true } } },
  },
  assignments: {
    include: {
      member: {
        include: { user: { select: { id: true, name: true, email: true, image: true } } },
      },
    },
  },
  planFindings: {
    include: {
      finding: {
        select: { id: true, content: true, status: true, severity: true },
      },
    },
  },
  workpapers: {
    select: { id: true, title: true, area: true, status: true, reference: true },
    orderBy: { createdAt: 'asc' as const },
  },
} as const;

@Injectable()
export class AuditProgramsService {
  private readonly logger = new Logger(AuditProgramsService.name);

  // ==================== Audit Programs ====================

  async findPrograms(organizationId: string) {
    return db.auditProgram.findMany({
      where: { organizationId },
      include: programInclude,
      orderBy: [{ year: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async findProgramById(organizationId: string, programId: string) {
    const program = await db.auditProgram.findFirst({
      where: { id: programId, organizationId },
      include: programInclude,
    });
    if (!program) throw new NotFoundException(`Audit program ${programId} not found`);
    return program;
  }

  async createProgram(organizationId: string, memberId: string, dto: CreateAuditProgramDto) {
    return db.auditProgram.create({
      data: {
        name: dto.name,
        description: dto.description,
        frequency: dto.frequency,
        year: dto.year,
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        endDate: dto.endDate ? new Date(dto.endDate) : undefined,
        frameworkId: dto.frameworkId,
        leadAuditorId: dto.leadAuditorId,
        createdById: memberId,
        organizationId,
      },
      include: programInclude,
    });
  }

  async updateProgram(organizationId: string, programId: string, dto: UpdateAuditProgramDto) {
    await this.findProgramById(organizationId, programId);
    return db.auditProgram.update({
      where: { id: programId },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.frequency !== undefined && { frequency: dto.frequency }),
        ...(dto.year !== undefined && { year: dto.year }),
        ...(dto.frameworkId !== undefined && { frameworkId: dto.frameworkId }),
        ...(dto.leadAuditorId !== undefined && { leadAuditorId: dto.leadAuditorId }),
        ...(dto.startDate !== undefined && {
          startDate: dto.startDate ? new Date(dto.startDate) : null,
        }),
        ...(dto.endDate !== undefined && {
          endDate: dto.endDate ? new Date(dto.endDate) : null,
        }),
      },
      include: programInclude,
    });
  }

  async deleteProgram(organizationId: string, programId: string) {
    await this.findProgramById(organizationId, programId);
    await db.auditProgram.delete({ where: { id: programId } });
    return { message: 'Audit program deleted successfully' };
  }

  // ==================== Audit Plans ====================

  async findPlans(organizationId: string, programId: string) {
    await this.findProgramById(organizationId, programId);
    return db.auditPlan.findMany({
      where: { auditProgramId: programId, organizationId },
      include: planInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findPlanById(organizationId: string, planId: string) {
    const plan = await db.auditPlan.findFirst({
      where: { id: planId, organizationId },
      include: planInclude,
    });
    if (!plan) throw new NotFoundException(`Audit plan ${planId} not found`);
    return plan;
  }

  async createPlan(
    organizationId: string,
    programId: string,
    memberId: string,
    dto: CreateAuditPlanDto,
  ) {
    await this.findProgramById(organizationId, programId);
    return db.auditPlan.create({
      data: {
        name: dto.name,
        description: dto.description,
        auditType: dto.auditType,
        scope: dto.scope,
        objectives: dto.objectives,
        methodology: dto.methodology,
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        endDate: dto.endDate ? new Date(dto.endDate) : undefined,
        fieldworkStart: dto.fieldworkStart ? new Date(dto.fieldworkStart) : undefined,
        fieldworkEnd: dto.fieldworkEnd ? new Date(dto.fieldworkEnd) : undefined,
        auditProgramId: programId,
        createdById: memberId,
        organizationId,
      },
      include: planInclude,
    });
  }

  async updatePlan(organizationId: string, planId: string, dto: UpdateAuditPlanDto) {
    await this.findPlanById(organizationId, planId);
    return db.auditPlan.update({
      where: { id: planId },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.auditType !== undefined && { auditType: dto.auditType }),
        ...(dto.scope !== undefined && { scope: dto.scope }),
        ...(dto.objectives !== undefined && { objectives: dto.objectives }),
        ...(dto.methodology !== undefined && { methodology: dto.methodology }),
        ...(dto.startDate !== undefined && {
          startDate: dto.startDate ? new Date(dto.startDate) : null,
        }),
        ...(dto.endDate !== undefined && {
          endDate: dto.endDate ? new Date(dto.endDate) : null,
        }),
        ...(dto.fieldworkStart !== undefined && {
          fieldworkStart: dto.fieldworkStart ? new Date(dto.fieldworkStart) : null,
        }),
        ...(dto.fieldworkEnd !== undefined && {
          fieldworkEnd: dto.fieldworkEnd ? new Date(dto.fieldworkEnd) : null,
        }),
      },
      include: planInclude,
    });
  }

  async deletePlan(organizationId: string, planId: string) {
    await this.findPlanById(organizationId, planId);
    await db.auditPlan.delete({ where: { id: planId } });
    return { message: 'Audit plan deleted successfully' };
  }

  async getPlanProgress(organizationId: string, planId: string) {
    const plan = await this.findPlanById(organizationId, planId);

    const totalFindings = plan.planFindings.length;
    const closedFindings = plan.planFindings.filter(
      (pf) => pf.finding.status === 'closed',
    ).length;

    const totalWorkpapers = plan.workpapers.length;
    const completedWorkpapers = plan.workpapers.filter(
      (wp) => wp.status === 'completed' || wp.status === 'reviewed',
    ).length;

    return {
      planId,
      status: plan.status,
      findings: { total: totalFindings, closed: closedFindings },
      workpapers: { total: totalWorkpapers, completed: completedWorkpapers },
      team: plan.assignments.length,
      overallProgress:
        totalFindings + totalWorkpapers > 0
          ? Math.round(
              ((closedFindings + completedWorkpapers) /
                (totalFindings + totalWorkpapers)) *
                100,
            )
          : 0,
    };
  }

  // ==================== Assignments ====================

  async addAssignment(
    organizationId: string,
    planId: string,
    memberId: string,
    role: string,
    area?: string,
    notes?: string,
  ) {
    await this.findPlanById(organizationId, planId);
    return db.auditorAssignment.create({
      data: {
        auditPlanId: planId,
        memberId,
        role: role as any,
        area,
        notes,
      },
      include: {
        member: {
          include: { user: { select: { id: true, name: true, email: true, image: true } } },
        },
      },
    });
  }

  async removeAssignment(organizationId: string, planId: string, assignmentId: string) {
    await this.findPlanById(organizationId, planId);
    await db.auditorAssignment.delete({ where: { id: assignmentId } });
    return { message: 'Assignment removed' };
  }

  // ==================== Plan Findings ====================

  async linkFinding(organizationId: string, planId: string, findingId: string) {
    await this.findPlanById(organizationId, planId);
    const finding = await db.finding.findFirst({ where: { id: findingId, organizationId } });
    if (!finding) throw new NotFoundException(`Finding ${findingId} not found`);

    return db.auditPlanFinding.create({
      data: { auditPlanId: planId, findingId },
    });
  }

  async unlinkFinding(organizationId: string, planId: string, findingId: string) {
    await this.findPlanById(organizationId, planId);
    await db.auditPlanFinding.deleteMany({
      where: { auditPlanId: planId, findingId },
    });
    return { message: 'Finding unlinked from plan' };
  }

  // ==================== Workpapers ====================

  async findWorkpapers(organizationId: string, planId: string) {
    await this.findPlanById(organizationId, planId);
    return db.workpaper.findMany({
      where: { auditPlanId: planId },
      include: {
        preparedBy: {
          include: { user: { select: { id: true, name: true, email: true, image: true } } },
        },
        reviewedBy: {
          include: { user: { select: { id: true, name: true, email: true, image: true } } },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async findWorkpaperById(organizationId: string, workpaperId: string) {
    const wp = await db.workpaper.findFirst({
      where: { id: workpaperId },
      include: {
        auditPlan: { select: { organizationId: true } },
        preparedBy: {
          include: { user: { select: { id: true, name: true, email: true, image: true } } },
        },
        reviewedBy: {
          include: { user: { select: { id: true, name: true, email: true, image: true } } },
        },
      },
    });
    if (!wp || wp.auditPlan.organizationId !== organizationId) {
      throw new NotFoundException(`Workpaper ${workpaperId} not found`);
    }
    return wp;
  }

  async createWorkpaper(
    organizationId: string,
    planId: string,
    memberId: string,
    dto: CreateWorkpaperDto,
  ) {
    await this.findPlanById(organizationId, planId);
    return db.workpaper.create({
      data: {
        title: dto.title,
        description: dto.description,
        area: dto.area,
        content: dto.content as any,
        conclusion: dto.conclusion,
        reference: dto.reference,
        auditPlanId: planId,
        preparedById: memberId,
      },
      include: {
        preparedBy: {
          include: { user: { select: { id: true, name: true, email: true, image: true } } },
        },
      },
    });
  }

  async updateWorkpaper(
    organizationId: string,
    workpaperId: string,
    dto: UpdateWorkpaperDto,
  ) {
    await this.findWorkpaperById(organizationId, workpaperId);
    return db.workpaper.update({
      where: { id: workpaperId },
      data: {
        ...(dto.title !== undefined && { title: dto.title }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.area !== undefined && { area: dto.area }),
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.content !== undefined && { content: dto.content as any }),
        ...(dto.conclusion !== undefined && { conclusion: dto.conclusion }),
        ...(dto.reference !== undefined && { reference: dto.reference }),
        ...(dto.reviewedById !== undefined && { reviewedById: dto.reviewedById }),
      },
    });
  }

  async deleteWorkpaper(organizationId: string, workpaperId: string) {
    await this.findWorkpaperById(organizationId, workpaperId);
    await db.workpaper.delete({ where: { id: workpaperId } });
    return { message: 'Workpaper deleted successfully' };
  }
}
