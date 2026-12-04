import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { db, ControlTestSampleResult, ControlTestStatus } from '@matproof/db';
import { CreateControlTestDto } from './dto/create-control-test.dto';
import { UpdateControlTestDto } from './dto/update-control-test.dto';
import { CreateSampleDto, UpdateSampleDto } from './dto/sample.dto';

/**
 * Control operating-effectiveness / design testing with sampling.
 * The assurance surface that lets an auditor perform and record
 * sampling-based control tests inside Matproof.
 */
@Injectable()
export class ControlTestsService {
  private async ensureControl(controlId: string, organizationId: string) {
    const control = await db.control.findUnique({
      where: { id: controlId },
      select: { id: true, organizationId: true },
    });
    if (!control || control.organizationId !== organizationId) {
      throw new NotFoundException('Control not found');
    }
    return control;
  }

  private async ensureTest(id: string, organizationId: string) {
    const test = await db.controlTest.findUnique({
      where: { id },
      select: { id: true, organizationId: true, status: true },
    });
    if (!test || test.organizationId !== organizationId) {
      throw new NotFoundException('Control test not found');
    }
    return test;
  }

  /** Keep sampleSize + exceptionsCount derived from the recorded samples. */
  private async recomputeAggregates(controlTestId: string) {
    const samples = await db.controlTestSample.findMany({
      where: { controlTestId },
      select: { result: true },
    });
    const sampleSize = samples.length;
    const exceptionsCount = samples.filter(
      (s) => s.result === ControlTestSampleResult.fail,
    ).length;
    await db.controlTest.update({
      where: { id: controlTestId },
      data: { sampleSize, exceptionsCount },
    });
  }

  async list(organizationId: string, controlId?: string) {
    return db.controlTest.findMany({
      where: { organizationId, ...(controlId ? { controlId } : {}) },
      include: { samples: true },
      orderBy: { testDate: 'desc' },
    });
  }

  async get(id: string, organizationId: string) {
    const test = await db.controlTest.findUnique({
      where: { id },
      include: { samples: { orderBy: { createdAt: 'asc' } } },
    });
    if (!test || test.organizationId !== organizationId) {
      throw new NotFoundException('Control test not found');
    }
    return test;
  }

  async create(
    organizationId: string,
    callerMemberId: string | undefined,
    dto: CreateControlTestDto,
  ) {
    await this.ensureControl(dto.controlId, organizationId);

    const testerId = dto.testerId ?? callerMemberId;
    if (!testerId) {
      throw new BadRequestException(
        'testerId is required (no acting member resolved from the session)',
      );
    }
    await this.ensureMember(testerId, organizationId);

    if (dto.frameworkInstanceId) {
      await this.ensureFrameworkInstance(dto.frameworkInstanceId, organizationId);
    }

    return db.controlTest.create({
      data: {
        controlId: dto.controlId,
        organizationId,
        frameworkInstanceId: dto.frameworkInstanceId ?? null,
        testerId,
        name: dto.name,
        description: dto.description ?? null,
        testType: dto.testType,
        method: dto.method,
        testDate: new Date(dto.testDate),
        periodStart: dto.periodStart ? new Date(dto.periodStart) : null,
        periodEnd: dto.periodEnd ? new Date(dto.periodEnd) : null,
        populationSize: dto.populationSize ?? null,
        samplingMethod: dto.samplingMethod ?? null,
      },
      include: { samples: true },
    });
  }

  async update(id: string, organizationId: string, dto: UpdateControlTestDto) {
    const existing = await this.ensureTest(id, organizationId);
    if (existing.status === ControlTestStatus.reviewed) {
      throw new ForbiddenException(
        'A reviewed test is locked; create a new test to re-assess',
      );
    }
    return db.controlTest.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.method !== undefined ? { method: dto.method } : {}),
        ...(dto.testDate !== undefined ? { testDate: new Date(dto.testDate) } : {}),
        ...(dto.periodStart !== undefined
          ? { periodStart: dto.periodStart ? new Date(dto.periodStart) : null }
          : {}),
        ...(dto.periodEnd !== undefined
          ? { periodEnd: dto.periodEnd ? new Date(dto.periodEnd) : null }
          : {}),
        ...(dto.populationSize !== undefined
          ? { populationSize: dto.populationSize }
          : {}),
        ...(dto.samplingMethod !== undefined
          ? { samplingMethod: dto.samplingMethod }
          : {}),
        ...(dto.designConclusion !== undefined
          ? { designConclusion: dto.designConclusion }
          : {}),
        ...(dto.operatingConclusion !== undefined
          ? { operatingConclusion: dto.operatingConclusion }
          : {}),
        ...(dto.conclusion !== undefined ? { conclusion: dto.conclusion } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
      include: { samples: true },
    });
  }

  async remove(id: string, organizationId: string) {
    await this.ensureTest(id, organizationId);
    await db.controlTest.delete({ where: { id } });
    return { deleted: true };
  }

  async review(id: string, organizationId: string, reviewerMemberId?: string) {
    const test = await this.ensureTest(id, organizationId);
    if (!reviewerMemberId) {
      throw new BadRequestException('No acting member resolved to sign the review');
    }
    if (test.status !== ControlTestStatus.completed) {
      throw new BadRequestException(
        'Only a completed test can be marked reviewed',
      );
    }
    return db.controlTest.update({
      where: { id },
      data: {
        status: ControlTestStatus.reviewed,
        reviewedById: reviewerMemberId,
        reviewedAt: new Date(),
      },
      include: { samples: true },
    });
  }

  async addSample(testId: string, organizationId: string, dto: CreateSampleDto) {
    const test = await this.ensureTest(testId, organizationId);
    if (test.status === ControlTestStatus.reviewed) {
      throw new ForbiddenException('Cannot add samples to a reviewed test');
    }
    try {
      const sample = await db.controlTestSample.create({
        data: {
          controlTestId: testId,
          sampleRef: dto.sampleRef,
          result: dto.result,
          note: dto.note ?? null,
          evidenceLinkId: dto.evidenceLinkId ?? null,
          testedAt: dto.testedAt ? new Date(dto.testedAt) : null,
        },
      });
      await this.recomputeAggregates(testId);
      return sample;
    } catch (e: unknown) {
      if (
        e &&
        typeof e === 'object' &&
        'code' in e &&
        (e as { code?: string }).code === 'P2002'
      ) {
        throw new BadRequestException(
          `Sample "${dto.sampleRef}" already exists on this test`,
        );
      }
      throw e;
    }
  }

  async updateSample(
    sampleId: string,
    organizationId: string,
    dto: UpdateSampleDto,
  ) {
    const sample = await db.controlTestSample.findUnique({
      where: { id: sampleId },
      select: { id: true, controlTestId: true, controlTest: { select: { organizationId: true, status: true } } },
    });
    if (!sample || sample.controlTest.organizationId !== organizationId) {
      throw new NotFoundException('Sample not found');
    }
    if (sample.controlTest.status === ControlTestStatus.reviewed) {
      throw new ForbiddenException('Cannot edit samples on a reviewed test');
    }
    const updated = await db.controlTestSample.update({
      where: { id: sampleId },
      data: {
        ...(dto.result !== undefined ? { result: dto.result } : {}),
        ...(dto.note !== undefined ? { note: dto.note } : {}),
        ...(dto.evidenceLinkId !== undefined
          ? { evidenceLinkId: dto.evidenceLinkId }
          : {}),
        ...(dto.testedAt !== undefined
          ? { testedAt: dto.testedAt ? new Date(dto.testedAt) : null }
          : {}),
      },
    });
    await this.recomputeAggregates(sample.controlTestId);
    return updated;
  }

  async removeSample(sampleId: string, organizationId: string) {
    const sample = await db.controlTestSample.findUnique({
      where: { id: sampleId },
      select: { id: true, controlTestId: true, controlTest: { select: { organizationId: true, status: true } } },
    });
    if (!sample || sample.controlTest.organizationId !== organizationId) {
      throw new NotFoundException('Sample not found');
    }
    if (sample.controlTest.status === ControlTestStatus.reviewed) {
      throw new ForbiddenException('Cannot delete samples on a reviewed test');
    }
    await db.controlTestSample.delete({ where: { id: sampleId } });
    await this.recomputeAggregates(sample.controlTestId);
    return { deleted: true };
  }

  private async ensureMember(memberId: string, organizationId: string) {
    const member = await db.member.findUnique({
      where: { id: memberId },
      select: { id: true, organizationId: true },
    });
    if (!member || member.organizationId !== organizationId) {
      throw new BadRequestException('Tester is not a member of this organization');
    }
  }

  private async ensureFrameworkInstance(id: string, organizationId: string) {
    const fi = await db.frameworkInstance.findUnique({
      where: { id },
      select: { id: true, organizationId: true },
    });
    if (!fi || fi.organizationId !== organizationId) {
      throw new BadRequestException('Framework instance not found in this organization');
    }
  }
}
