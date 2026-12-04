import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { db, hasModule } from '@matproof/db';
import { ResilienceProgrammeStatus, type Prisma } from '@matproof/db';
import { runs, tasks } from '@trigger.dev/sdk/v3';
import { CreateResilienceProgrammeDto } from './dto/create-resilience-programme.dto';
import { UpdateResilienceProgrammeDto } from './dto/update-resilience-programme.dto';
import { ListResilienceProgrammesQueryDto } from './dto/list-resilience-programmes.dto';

/** DORA Art. 26 TLPT periodicity for significant entities. */
const TLPT_CADENCE_YEARS = 3;

/** Shape of a single test in the assembled programme scope (Art. 25 catalogue). */
export interface ProgrammeScopeTest {
  providerRunId: string;
  createdAt: Date;
  isTlpt: boolean;
  tlptTier: string | null;
  tlptScenario: string | null;
  threatActorRef: string | null;
  targetUrl: string | null;
}

export interface AssembledScope {
  tests: ProgrammeScopeTest[];
  scopeRunIds: string[];
  lastTlptCompletedAt: Date | null;
  nextTlptDueAt: Date | null;
}

@Injectable()
export class ResilienceProgrammesService {
  private readonly logger = new Logger(ResilienceProgrammesService.name);

  /**
   * The programme spans BOTH paid products: the tests come from the pentest
   * product, the DORA framework from compliance. Fail closed (403) if either
   * is absent — with a message the UI turns into an upsell.
   */
  private async assertProducts(organizationId: string): Promise<void> {
    const [pentest, compliance] = await Promise.all([
      hasModule(db, organizationId, 'pentest'),
      hasModule(db, organizationId, 'compliance'),
    ]);
    if (!pentest || !compliance) {
      const missing = [
        !pentest ? 'Penetration Testing' : null,
        !compliance ? 'Compliance' : null,
      ].filter(Boolean);
      throw new ForbiddenException(
        `The DORA Resilience Testing Programme requires both the Penetration Testing and Compliance products. Missing: ${missing.join(' + ')}.`,
      );
    }
  }

  /** Resolve + validate a DORA framework instance the programme attaches to. */
  private async assertDoraInstance(
    frameworkInstanceId: string,
    organizationId: string,
  ): Promise<void> {
    const instance = await db.frameworkInstance.findFirst({
      where: { id: frameworkInstanceId, organizationId, deletedAt: null },
      select: { id: true, framework: { select: { name: true } } },
    });
    if (!instance) {
      throw new NotFoundException(
        `Framework instance ${frameworkInstanceId} not found in organization ${organizationId}`,
      );
    }
    if (!/dora/i.test(instance.framework?.name ?? '')) {
      throw new BadRequestException(
        'Resilience Testing Programmes can only be attached to a DORA framework instance.',
      );
    }
  }

  /**
   * Pull the org's pentest runs in the period and derive the Art. 25 test
   * catalogue + the Art. 26 TLPT cadence. Uses the local run markers (which
   * carry the TLPT metadata); no engine round-trip needed. `createdAt` is the
   * TLPT-date proxy (local markers don't store a completion timestamp).
   */
  async assembleScope(
    organizationId: string,
    periodStart: Date,
    periodEnd: Date,
  ): Promise<AssembledScope> {
    const runRows = await db.securityPenetrationTestRun.findMany({
      where: {
        organizationId,
        createdAt: { gte: periodStart, lte: periodEnd },
      },
      orderBy: { createdAt: 'asc' },
      select: {
        providerRunId: true,
        createdAt: true,
        isTlpt: true,
        tlptTier: true,
        tlptScenario: true,
        threatActorRef: true,
      },
    });

    const tests: ProgrammeScopeTest[] = runRows.map((r) => ({
      providerRunId: r.providerRunId,
      createdAt: r.createdAt,
      isTlpt: r.isTlpt,
      tlptTier: r.tlptTier,
      tlptScenario: r.tlptScenario,
      threatActorRef: r.threatActorRef,
      targetUrl: null,
    }));

    // Cadence: latest TLPT-flagged run in scope drives last/next-due. If no
    // TLPT in this period, both stay null (the UI then surfaces "TLPT due").
    const tlptRuns = runRows.filter((r) => r.isTlpt);
    const lastTlptCompletedAt =
      tlptRuns.length > 0 ? tlptRuns[tlptRuns.length - 1]!.createdAt : null;
    const nextTlptDueAt = lastTlptCompletedAt
      ? new Date(
          new Date(lastTlptCompletedAt).setFullYear(
            lastTlptCompletedAt.getFullYear() + TLPT_CADENCE_YEARS,
          ),
        )
      : null;

    return {
      tests,
      scopeRunIds: runRows.map((r) => r.providerRunId),
      lastTlptCompletedAt,
      nextTlptDueAt,
    };
  }

  async list(organizationId: string, query: ListResilienceProgrammesQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 25;

    const where: Prisma.ResilienceTestingProgrammeWhereInput = {
      organizationId,
      ...(query.frameworkInstanceId
        ? { frameworkInstanceId: query.frameworkInstanceId }
        : {}),
      ...(query.status ? { status: query.status } : {}),
    };

    const [data, total] = await Promise.all([
      db.resilienceTestingProgramme.findMany({
        where,
        orderBy: { periodStart: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          approvedBy: {
            select: { id: true, jobTitle: true, user: { select: { name: true, email: true } } },
          },
        },
      }),
      db.resilienceTestingProgramme.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }

  async findById(id: string, organizationId: string) {
    const programme = await db.resilienceTestingProgramme.findFirst({
      where: { id, organizationId },
      include: {
        frameworkInstance: {
          select: { id: true, framework: { select: { name: true } } },
        },
        approvedBy: {
          select: { id: true, jobTitle: true, user: { select: { name: true, email: true } } },
        },
      },
    });

    if (!programme) {
      throw new NotFoundException(
        `Resilience Testing Programme ${id} not found in organization ${organizationId}`,
      );
    }

    return programme;
  }

  async create(organizationId: string, dto: CreateResilienceProgrammeDto) {
    await this.assertProducts(organizationId);
    await this.assertDoraInstance(dto.frameworkInstanceId, organizationId);

    // Default to the current calendar year if no period is supplied.
    const now = new Date();
    const periodStart = dto.periodStart
      ? new Date(dto.periodStart)
      : new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
    const periodEnd = dto.periodEnd
      ? new Date(dto.periodEnd)
      : new Date(Date.UTC(now.getUTCFullYear(), 11, 31, 23, 59, 59, 999));

    if (periodEnd <= periodStart) {
      throw new BadRequestException('periodEnd must be after periodStart.');
    }

    const existing = await db.resilienceTestingProgramme.findUnique({
      where: {
        organizationId_frameworkInstanceId_periodStart: {
          organizationId,
          frameworkInstanceId: dto.frameworkInstanceId,
          periodStart,
        },
      },
      select: { id: true },
    });
    if (existing) {
      throw new BadRequestException(
        'A resilience testing programme already exists for this framework instance and period.',
      );
    }

    const scope = await this.assembleScope(organizationId, periodStart, periodEnd);

    const programme = await db.resilienceTestingProgramme.create({
      data: {
        organizationId,
        frameworkInstanceId: dto.frameworkInstanceId,
        status: ResilienceProgrammeStatus.draft,
        periodStart,
        periodEnd,
        scopeRunIds: scope.scopeRunIds as Prisma.InputJsonValue,
        lastTlptCompletedAt: scope.lastTlptCompletedAt,
        nextTlptDueAt: scope.nextTlptDueAt,
      },
    });

    this.logger.log(
      `Created resilience programme ${programme.id} (org=${organizationId}, instance=${dto.frameworkInstanceId}, ${scope.scopeRunIds.length} tests in scope, ${scope.lastTlptCompletedAt ? 'TLPT present' : 'no TLPT'})`,
    );

    return programme;
  }

  async updateSections(
    id: string,
    organizationId: string,
    dto: UpdateResilienceProgrammeDto,
  ) {
    const existing = await this.findById(id, organizationId);

    if (existing.status === ResilienceProgrammeStatus.approved) {
      throw new BadRequestException(
        'Cannot edit an approved programme. Transition to needs_update first.',
      );
    }
    if (existing.status === ResilienceProgrammeStatus.archived) {
      throw new BadRequestException('Cannot edit an archived programme.');
    }

    return db.resilienceTestingProgramme.update({
      where: { id },
      data: {
        ...(dto.programmeGovernance !== undefined && {
          programmeGovernance: dto.programmeGovernance as Prisma.InputJsonValue,
        }),
        ...(dto.testInventory !== undefined && {
          testInventory: dto.testInventory as Prisma.InputJsonValue,
        }),
        ...(dto.tlptSummary !== undefined && {
          tlptSummary: dto.tlptSummary as Prisma.InputJsonValue,
        }),
        ...(dto.testerIndependence !== undefined && {
          testerIndependence: dto.testerIndependence as Prisma.InputJsonValue,
        }),
        ...(dto.executiveSummary !== undefined && {
          executiveSummary: dto.executiveSummary as Prisma.InputJsonValue,
        }),
      },
    });
  }

  async generateDraft(id: string, organizationId: string) {
    const programme = await this.findById(id, organizationId);

    if (programme.status === ResilienceProgrammeStatus.archived) {
      throw new BadRequestException(
        'Cannot generate a draft for an archived programme.',
      );
    }

    // Refresh scope at generation time so the draft reflects the latest runs.
    const scope = await this.assembleScope(
      organizationId,
      programme.periodStart,
      programme.periodEnd,
    );

    const handle = await tasks.trigger('resilience-programme-generator', {
      programmeId: programme.id,
      organizationId,
    });

    await db.resilienceTestingProgramme.update({
      where: { id: programme.id },
      data: {
        triggerRunId: handle.id,
        generationStartedAt: new Date(),
        scopeRunIds: scope.scopeRunIds as Prisma.InputJsonValue,
        lastTlptCompletedAt: scope.lastTlptCompletedAt,
        nextTlptDueAt: scope.nextTlptDueAt,
      },
    });

    this.logger.log(
      `Triggered resilience-programme-generator for ${programme.id} → run ${handle.id}`,
    );

    return { runId: handle.id, programmeId: programme.id };
  }

  async getRunStatus(id: string, organizationId: string) {
    const programme = await db.resilienceTestingProgramme.findFirst({
      where: { id, organizationId },
      select: {
        id: true,
        triggerRunId: true,
        generationStartedAt: true,
        llmDraftedAt: true,
      },
    });

    if (!programme) {
      throw new NotFoundException(
        `Resilience Testing Programme ${id} not found in organization ${organizationId}`,
      );
    }

    if (!programme.triggerRunId) {
      return {
        isGenerating: false,
        isCompleted: true,
        isSuccess: !!programme.llmDraftedAt,
        runId: null,
        startedAt: programme.generationStartedAt,
        error: null,
      };
    }

    try {
      const run = await runs.retrieve(programme.triggerRunId);
      return {
        isGenerating: !run.isCompleted,
        isCompleted: run.isCompleted,
        isSuccess: run.isCompleted && run.isSuccess,
        runId: programme.triggerRunId,
        startedAt: programme.generationStartedAt,
        error:
          run.isCompleted && !run.isSuccess
            ? run.error?.message ?? 'Generation failed'
            : null,
      };
    } catch (err) {
      this.logger.warn(
        `runs.retrieve failed for ${programme.triggerRunId}: ${err instanceof Error ? err.message : String(err)}`,
      );
      return {
        isGenerating: false,
        isCompleted: true,
        isSuccess: !!programme.llmDraftedAt,
        runId: programme.triggerRunId,
        startedAt: programme.generationStartedAt,
        error: null,
      };
    }
  }

  async submitForReview(id: string, organizationId: string) {
    const programme = await this.findById(id, organizationId);

    if (
      programme.status !== ResilienceProgrammeStatus.draft &&
      programme.status !== ResilienceProgrammeStatus.needs_update
    ) {
      throw new BadRequestException(
        `Cannot submit a programme in status "${programme.status}" for review. Must be draft or needs_update.`,
      );
    }

    return db.resilienceTestingProgramme.update({
      where: { id },
      data: { status: ResilienceProgrammeStatus.in_review },
    });
  }

  async approve(id: string, organizationId: string, memberId: string | undefined) {
    if (!memberId) {
      throw new BadRequestException(
        'Approving a programme requires a session-authenticated member (API-key approval is not permitted).',
      );
    }

    const programme = await this.findById(id, organizationId);

    if (programme.status !== ResilienceProgrammeStatus.in_review) {
      throw new BadRequestException(
        `Cannot approve a programme in status "${programme.status}". Must be in_review.`,
      );
    }

    return db.resilienceTestingProgramme.update({
      where: { id },
      data: {
        status: ResilienceProgrammeStatus.approved,
        approvedAt: new Date(),
        approvedById: memberId,
      },
    });
  }

  async markNeedsUpdate(id: string, organizationId: string) {
    const programme = await this.findById(id, organizationId);

    if (programme.status === ResilienceProgrammeStatus.archived) {
      throw new BadRequestException(
        'Cannot mark an archived programme as needing update.',
      );
    }

    return db.resilienceTestingProgramme.update({
      where: { id },
      data: { status: ResilienceProgrammeStatus.needs_update },
    });
  }

  async archive(id: string, organizationId: string) {
    await this.findById(id, organizationId);

    return db.resilienceTestingProgramme.update({
      where: { id },
      data: {
        status: ResilienceProgrammeStatus.archived,
        archivedAt: new Date(),
      },
    });
  }
}
