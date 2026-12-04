import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';

jest.mock('@matproof/db', () => ({
  ControlTestSampleResult: { pass: 'pass', fail: 'fail', not_applicable: 'not_applicable' },
  ControlTestStatus: { draft: 'draft', in_progress: 'in_progress', completed: 'completed', reviewed: 'reviewed' },
  db: {
    control: { findUnique: jest.fn() },
    member: { findUnique: jest.fn() },
    frameworkInstance: { findUnique: jest.fn() },
    controlTest: { findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn() },
    controlTestSample: { findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn() },
  },
}));

import { db } from '@matproof/db';
import { ControlTestsService } from './control-tests.service';

const ORG = 'org_a';
const OTHER = 'org_b';
const CTL = 'ctl_1';
const MEM = 'mem_1';
const TEST = 'ctt_1';

const anyDb = db as unknown as Record<string, Record<string, jest.Mock>>;

describe('ControlTestsService', () => {
  let svc: ControlTestsService;
  beforeEach(() => {
    jest.clearAllMocks();
    svc = new ControlTestsService();
  });

  describe('create', () => {
    it('rejects a control from another org', async () => {
      anyDb.control.findUnique.mockResolvedValue({ id: CTL, organizationId: OTHER });
      await expect(
        svc.create(ORG, MEM, { controlId: CTL, name: 'T', testType: 'design', method: 'inquiry', testDate: '2026-06-01' } as never),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('requires a tester when none on session and none in dto', async () => {
      anyDb.control.findUnique.mockResolvedValue({ id: CTL, organizationId: ORG });
      await expect(
        svc.create(ORG, undefined, { controlId: CTL, name: 'T', testType: 'design', method: 'inquiry', testDate: '2026-06-01' } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('creates with the caller as tester', async () => {
      anyDb.control.findUnique.mockResolvedValue({ id: CTL, organizationId: ORG });
      anyDb.member.findUnique.mockResolvedValue({ id: MEM, organizationId: ORG });
      anyDb.controlTest.create.mockResolvedValue({ id: TEST });
      const res = await svc.create(ORG, MEM, {
        controlId: CTL, name: 'Op test', testType: 'operating_effectiveness', method: 'inspection', testDate: '2026-06-01',
      } as never);
      expect(res).toEqual({ id: TEST });
      expect(anyDb.controlTest.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ testerId: MEM, organizationId: ORG }) }),
      );
    });
  });

  describe('review', () => {
    it('only reviews a completed test', async () => {
      anyDb.controlTest.findUnique.mockResolvedValue({ id: TEST, organizationId: ORG, status: 'in_progress' });
      await expect(svc.review(TEST, ORG, MEM)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('signs off a completed test', async () => {
      anyDb.controlTest.findUnique.mockResolvedValue({ id: TEST, organizationId: ORG, status: 'completed' });
      anyDb.controlTest.update.mockResolvedValue({ id: TEST, status: 'reviewed' });
      const res = await svc.review(TEST, ORG, MEM);
      expect(res).toEqual({ id: TEST, status: 'reviewed' });
      expect(anyDb.controlTest.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'reviewed', reviewedById: MEM }) }),
      );
    });
  });

  describe('addSample', () => {
    it('blocks adding to a reviewed test', async () => {
      anyDb.controlTest.findUnique.mockResolvedValue({ id: TEST, organizationId: ORG, status: 'reviewed' });
      await expect(
        svc.addSample(TEST, ORG, { sampleRef: 'A', result: 'pass' } as never),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('recomputes exceptionsCount from fail samples', async () => {
      anyDb.controlTest.findUnique.mockResolvedValue({ id: TEST, organizationId: ORG, status: 'in_progress' });
      anyDb.controlTestSample.create.mockResolvedValue({ id: 'cts_1' });
      anyDb.controlTestSample.findMany.mockResolvedValue([{ result: 'pass' }, { result: 'fail' }, { result: 'fail' }]);
      await svc.addSample(TEST, ORG, { sampleRef: 'A', result: 'fail' } as never);
      expect(anyDb.controlTest.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { sampleSize: 3, exceptionsCount: 2 } }),
      );
    });
  });
});
