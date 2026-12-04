import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

const triggerMock = jest.fn();
const runsRetrieveMock = jest.fn();
const hasModuleMock = jest.fn();

jest.mock('@trigger.dev/sdk/v3', () => ({
  tasks: { trigger: (...args: unknown[]) => triggerMock(...args) },
  runs: { retrieve: (...args: unknown[]) => runsRetrieveMock(...args) },
}));

jest.mock('@matproof/db', () => ({
  ResilienceProgrammeStatus: {
    draft: 'draft',
    in_review: 'in_review',
    approved: 'approved',
    needs_update: 'needs_update',
    archived: 'archived',
  },
  hasModule: (...args: unknown[]) => hasModuleMock(...args),
  db: {
    resilienceTestingProgramme: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    frameworkInstance: { findFirst: jest.fn() },
    securityPenetrationTestRun: { findMany: jest.fn() },
    organization: { findFirst: jest.fn() },
  },
}));

import { db } from '@matproof/db';
import { ResilienceProgrammesService } from './resilience-programmes.service';

type MockDb = {
  resilienceTestingProgramme: Record<string, jest.Mock>;
  frameworkInstance: Record<string, jest.Mock>;
  securityPenetrationTestRun: Record<string, jest.Mock>;
  organization: Record<string, jest.Mock>;
};

const ORG = 'org_aaa';
const DORA_INSTANCE = 'frm_dora';

describe('ResilienceProgrammesService', () => {
  let service: ResilienceProgrammesService;
  const mockDb = db as unknown as MockDb;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ResilienceProgrammesService();
    // Default: both products present, valid DORA instance, no duplicate.
    hasModuleMock.mockResolvedValue(true);
    mockDb.frameworkInstance.findFirst.mockResolvedValue({
      id: DORA_INSTANCE,
      framework: { name: 'DORA' },
    });
    mockDb.resilienceTestingProgramme.findUnique.mockResolvedValue(null);
    mockDb.securityPenetrationTestRun.findMany.mockResolvedValue([]);
    mockDb.resilienceTestingProgramme.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'rtp_1', ...data }),
    );
  });

  describe('create', () => {
    it('requires BOTH the pentest and compliance products (403 otherwise)', async () => {
      hasModuleMock.mockImplementation((_db, _org, key: string) =>
        Promise.resolve(key === 'pentest'),
      );

      await expect(
        service.create(ORG, { frameworkInstanceId: DORA_INSTANCE }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockDb.resilienceTestingProgramme.create).not.toHaveBeenCalled();
    });

    it('rejects a non-DORA framework instance', async () => {
      mockDb.frameworkInstance.findFirst.mockResolvedValueOnce({
        id: 'frm_iso',
        framework: { name: 'ISO 27001' },
      });

      await expect(
        service.create(ORG, { frameworkInstanceId: 'frm_iso' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('404s when the framework instance is not in the org', async () => {
      mockDb.frameworkInstance.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.create(ORG, { frameworkInstanceId: 'frm_missing' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('blocks a duplicate programme for the same instance + period', async () => {
      mockDb.resilienceTestingProgramme.findUnique.mockResolvedValueOnce({
        id: 'rtp_existing',
      });

      await expect(
        service.create(ORG, {
          frameworkInstanceId: DORA_INSTANCE,
          periodStart: '2026-01-01T00:00:00.000Z',
          periodEnd: '2026-12-31T23:59:59.999Z',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('derives the TLPT cadence (last + 3y) from the latest TLPT run in scope', async () => {
      mockDb.securityPenetrationTestRun.findMany.mockResolvedValueOnce([
        {
          providerRunId: 'run_1',
          createdAt: new Date('2026-02-01T00:00:00Z'),
          isTlpt: false,
          tlptTier: null,
          tlptScenario: null,
          threatActorRef: null,
        },
        {
          providerRunId: 'run_2',
          createdAt: new Date('2026-03-15T00:00:00Z'),
          isTlpt: true,
          tlptTier: 'red_team',
          tlptScenario: 'APT29 supply chain',
          threatActorRef: 'G0016',
        },
      ]);

      await service.create(ORG, {
        frameworkInstanceId: DORA_INSTANCE,
        periodStart: '2026-01-01T00:00:00.000Z',
        periodEnd: '2026-12-31T23:59:59.999Z',
      });

      const created = mockDb.resilienceTestingProgramme.create.mock.calls[0][0]
        .data as {
        scopeRunIds: string[];
        lastTlptCompletedAt: Date | null;
        nextTlptDueAt: Date | null;
      };
      expect(created.scopeRunIds).toEqual(['run_1', 'run_2']);
      expect(created.lastTlptCompletedAt).toEqual(new Date('2026-03-15T00:00:00Z'));
      expect(created.nextTlptDueAt?.getUTCFullYear()).toBe(2029);
    });

    it('leaves the cadence null when no TLPT run is in scope', async () => {
      mockDb.securityPenetrationTestRun.findMany.mockResolvedValueOnce([
        {
          providerRunId: 'run_1',
          createdAt: new Date('2026-02-01T00:00:00Z'),
          isTlpt: false,
          tlptTier: null,
          tlptScenario: null,
          threatActorRef: null,
        },
      ]);

      await service.create(ORG, { frameworkInstanceId: DORA_INSTANCE });

      const created = mockDb.resilienceTestingProgramme.create.mock.calls[0][0]
        .data as { lastTlptCompletedAt: Date | null; nextTlptDueAt: Date | null };
      expect(created.lastTlptCompletedAt).toBeNull();
      expect(created.nextTlptDueAt).toBeNull();
    });
  });

  describe('lifecycle guards', () => {
    const programme = (status: string) => ({
      id: 'rtp_1',
      organizationId: ORG,
      status,
      periodStart: new Date('2026-01-01'),
      periodEnd: new Date('2026-12-31'),
      frameworkInstance: { id: DORA_INSTANCE, framework: { name: 'DORA' } },
      approvedBy: null,
    });

    it('refuses to approve a programme that is not in_review', async () => {
      mockDb.resilienceTestingProgramme.findFirst.mockResolvedValueOnce(
        programme('draft'),
      );
      await expect(service.approve('rtp_1', ORG, 'mem_1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('refuses approval without a session member', async () => {
      await expect(
        service.approve('rtp_1', ORG, undefined),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('blocks edits to an approved programme', async () => {
      mockDb.resilienceTestingProgramme.findFirst.mockResolvedValueOnce(
        programme('approved'),
      );
      await expect(
        service.updateSections('rtp_1', ORG, { executiveSummary: { overview: 'x' } }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('approves an in_review programme, stamping approver', async () => {
      mockDb.resilienceTestingProgramme.findFirst.mockResolvedValueOnce(
        programme('in_review'),
      );
      mockDb.resilienceTestingProgramme.update.mockResolvedValueOnce({});

      await service.approve('rtp_1', ORG, 'mem_1');

      expect(mockDb.resilienceTestingProgramme.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'rtp_1' },
          data: expect.objectContaining({
            status: 'approved',
            approvedById: 'mem_1',
            approvedAt: expect.any(Date),
          }),
        }),
      );
    });
  });
});
