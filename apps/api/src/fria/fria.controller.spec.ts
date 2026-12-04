/**
 * Controller integration test for FriaController. Boots a minimal NestJS
 * app with FriaController + a mocked FriaService, then drives it via
 * supertest. Catches HTTP-layer regressions that the service spec can't
 * see: DTO validation (whitelist + forbidNonWhitelisted), URI versioning,
 * Content-Type / Content-Disposition headers on PDF export, error-status
 * mapping, and that the guards are wired (we bypass them with stubs).
 */

// Stub the guard module dependencies. Importing HybridAuthGuard /
// PermissionGuard transitively loads Better Auth's ESM runtime + a Prisma
// client at module-eval time, neither of which Jest's CommonJS transformer
// can handle. We override the guards via DI below anyway, so the real
// implementations are never executed.
jest.mock('@db', () => ({ db: {} }), { virtual: true });
jest.mock('@matproof/db', () => ({
  db: {},
  FriaReason: {
    first_use: 'first_use',
    substantial_modification: 'substantial_modification',
    periodic_review: 'periodic_review',
  },
  FriaStatus: {
    draft: 'draft',
    in_review: 'in_review',
    approved: 'approved',
    needs_update: 'needs_update',
    archived: 'archived',
  },
}));
jest.mock('../auth/auth.server', () => ({
  auth: { api: { getSession: jest.fn() } },
}));
jest.mock('../auth/hybrid-auth.guard', () => ({
  HybridAuthGuard: class MockHybridAuthGuard {
    canActivate() {
      return true;
    }
  },
}));
jest.mock('../auth/permission.guard', () => ({
  PermissionGuard: class MockPermissionGuard {
    canActivate() {
      return true;
    }
  },
}));

import {
  BadRequestException,
  INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { FriaController } from './fria.controller';
import { FriaService } from './fria.service';

describe('FriaController (HTTP)', () => {
  let app: INestApplication;
  let service: jest.Mocked<FriaService>;

  // Auth guard stub: pretend the request is session-authenticated and
  // injects a member context, so controller code that reads
  // request.memberId / .userId / .authType doesn't trip.
  const allowAuth = {
    canActivate: (ctx: any) => {
      const req = ctx.switchToHttp().getRequest();
      req.organizationId = 'org_test';
      req.authType = 'session';
      req.memberId = 'mem_test';
      req.userId = 'usr_test';
      req.userEmail = 'test@matproof.com';
      return true;
    },
  };
  const allowPermission = { canActivate: () => true };

  beforeEach(async () => {
    const serviceMock = {
      list: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      updateSections: jest.fn(),
      generateDraft: jest.fn(),
      getRunStatus: jest.fn(),
      submitForReview: jest.fn(),
      approve: jest.fn(),
      markNeedsUpdate: jest.fn(),
      archive: jest.fn(),
      exportPdf: jest.fn(),
    };

    const mod = await Test.createTestingModule({
      controllers: [FriaController],
      providers: [{ provide: FriaService, useValue: serviceMock }],
    })
      .overrideGuard(HybridAuthGuard)
      .useValue(allowAuth)
      .overrideGuard(PermissionGuard)
      .useValue(allowPermission)
      .compile();

    app = mod.createNestApplication();
    // Mirror prod main.ts wiring so the test exercises the same
    // ValidationPipe + URI versioning behaviour.
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    await app.init();

    service = mod.get(FriaService) as jest.Mocked<FriaService>;
  });

  afterEach(async () => {
    await app.close();
  });

  // ---------- POST /v1/fria ----------

  describe('POST /v1/fria', () => {
    it('rejects empty body (DTO validation)', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/fria')
        .send({});
      expect(res.status).toBe(400);
      expect(service.create).not.toHaveBeenCalled();
    });

    it('rejects invalid reasonForAssessment enum', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/fria')
        .send({
          aiSystemId: 'ais_1',
          reasonForAssessment: 'bogus_reason',
        });
      expect(res.status).toBe(400);
    });

    it('rejects unknown fields (forbidNonWhitelisted)', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/fria')
        .send({
          aiSystemId: 'ais_1',
          reasonForAssessment: 'first_use',
          maliciousExtraField: 'pwn',
        });
      expect(res.status).toBe(400);
    });

    it('forwards a valid body to the service', async () => {
      service.create.mockResolvedValue({ id: 'fria_1' } as any);

      const res = await request(app.getHttpServer())
        .post('/v1/fria')
        .send({
          aiSystemId: 'ais_1',
          reasonForAssessment: 'first_use',
        });

      expect(res.status).toBe(201);
      expect(service.create).toHaveBeenCalledWith('org_test', {
        aiSystemId: 'ais_1',
        reasonForAssessment: 'first_use',
      });
    });
  });

  // ---------- GET /v1/fria ----------

  describe('GET /v1/fria', () => {
    it('returns the paginated list', async () => {
      service.list.mockResolvedValue({
        data: [],
        total: 0,
        page: 1,
        pageSize: 25,
      } as any);

      const res = await request(app.getHttpServer()).get('/v1/fria');

      expect(res.status).toBe(200);
      expect(res.body.total).toBe(0);
    });

    it('parses status filter from query string', async () => {
      service.list.mockResolvedValue({
        data: [],
        total: 0,
        page: 1,
        pageSize: 25,
      } as any);

      await request(app.getHttpServer())
        .get('/v1/fria')
        .query({ status: 'approved', aiSystemId: 'ais_1' });

      expect(service.list).toHaveBeenCalledWith(
        'org_test',
        expect.objectContaining({ status: 'approved', aiSystemId: 'ais_1' }),
      );
    });

    it('rejects an invalid status enum in the query', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/fria')
        .query({ status: 'not_a_status' });

      expect(res.status).toBe(400);
      expect(service.list).not.toHaveBeenCalled();
    });
  });

  // ---------- POST /v1/fria/:id/generate-draft ----------

  describe('POST /v1/fria/:id/generate-draft', () => {
    it('returns 202 with runId on success', async () => {
      service.generateDraft.mockResolvedValue({
        runId: 'run_1',
        friaId: 'fria_1',
      });

      const res = await request(app.getHttpServer())
        .post('/v1/fria/fria_1/generate-draft')
        .send();

      expect(res.status).toBe(202);
      expect(res.body).toEqual({ runId: 'run_1', friaId: 'fria_1' });
    });
  });

  // ---------- GET /v1/fria/:id/run-status ----------

  describe('GET /v1/fria/:id/run-status', () => {
    it('returns 200 with the run-status shape from the service', async () => {
      service.getRunStatus.mockResolvedValue({
        isGenerating: true,
        isCompleted: false,
        isSuccess: false,
        runId: 'run_xyz',
        startedAt: new Date('2026-05-24T10:00:00Z'),
        error: null,
      } as any);

      const res = await request(app.getHttpServer()).get(
        '/v1/fria/fria_1/run-status',
      );

      expect(res.status).toBe(200);
      expect(res.body.isGenerating).toBe(true);
      expect(res.body.runId).toBe('run_xyz');
      expect(service.getRunStatus).toHaveBeenCalledWith('fria_1', 'org_test');
    });
  });

  // ---------- POST /v1/fria/:id/approve ----------

  describe('POST /v1/fria/:id/approve', () => {
    it('forwards the memberId from the auth context (NOT API key)', async () => {
      service.approve.mockResolvedValue({ id: 'fria_1' } as any);

      await request(app.getHttpServer())
        .post('/v1/fria/fria_1/approve')
        .send();

      expect(service.approve).toHaveBeenCalledWith(
        'fria_1',
        'org_test',
        'mem_test',
      );
    });

    it('surfaces BadRequest from the service as 400', async () => {
      service.approve.mockRejectedValue(
        new BadRequestException('Cannot approve a FRIA in status "draft".'),
      );

      const res = await request(app.getHttpServer())
        .post('/v1/fria/fria_1/approve')
        .send();

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Cannot approve/);
    });
  });

  // ---------- PATCH /v1/fria/:id ----------

  describe('PATCH /v1/fria/:id', () => {
    it('accepts a partial body', async () => {
      service.updateSections.mockResolvedValue({ id: 'fria_1' } as any);

      const res = await request(app.getHttpServer())
        .patch('/v1/fria/fria_1')
        .send({ humanOversightMeasures: { complaintChannel: 'edited' } });

      expect(res.status).toBe(200);
      expect(service.updateSections).toHaveBeenCalledWith(
        'fria_1',
        'org_test',
        { humanOversightMeasures: { complaintChannel: 'edited' } },
      );
    });
  });

  // ---------- GET /v1/fria/:id/export-pdf ----------

  describe('GET /v1/fria/:id/export-pdf', () => {
    it('streams application/pdf with attachment Content-Disposition', async () => {
      const pdfBytes = Buffer.from('%PDF-1.4 fake stream');
      service.exportPdf.mockResolvedValue({
        filename: 'FRIA_Test_2026-05-22.pdf',
        bytes: pdfBytes,
      });

      const res = await request(app.getHttpServer())
        .get('/v1/fria/fria_1/export-pdf')
        .buffer(true);

      expect(res.status).toBe(200);
      expect(res.header['content-type']).toMatch(/application\/pdf/);
      expect(res.header['content-disposition']).toMatch(
        /attachment;\s*filename="FRIA_Test_2026-05-22\.pdf"/,
      );
      expect(res.header['content-length']).toBe(String(pdfBytes.length));
    });
  });

  // ---------- DELETE /v1/fria/:id ----------

  describe('DELETE /v1/fria/:id', () => {
    it('returns the archived FRIA', async () => {
      service.archive.mockResolvedValue({
        id: 'fria_1',
        status: 'archived',
      } as any);

      const res = await request(app.getHttpServer())
        .delete('/v1/fria/fria_1')
        .send();

      expect(res.status).toBe(200);
      expect(service.archive).toHaveBeenCalledWith('fria_1', 'org_test');
    });
  });
});
