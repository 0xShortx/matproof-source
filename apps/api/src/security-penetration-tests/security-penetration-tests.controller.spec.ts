// Stub the guard module dependencies. Importing HybridAuthGuard /
// PermissionGuard transitively loads Better Auth's ESM runtime + a Prisma
// client at module-eval time, neither of which Jest's CommonJS transformer
// can handle. The guards are never executed here — we call controller
// methods directly.
jest.mock('@matproof/db', () => ({ db: {} }));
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

import { SecurityPenetrationTestsController } from './security-penetration-tests.controller';
import type { SecurityPenetrationTestsService } from './security-penetration-tests.service';
import type { Request as ExpressRequest } from 'express';

describe('SecurityPenetrationTestsController', () => {
  const createReportMock = jest.fn();
  const listReportsMock = jest.fn();
  const getReportMock = jest.fn();
  const getReportProgressMock = jest.fn();
  const getReportOutputMock = jest.fn();
  const getReportPdfMock = jest.fn();
  const handleWebhookMock = jest.fn();
  const verifyFindingFixMock = jest.fn();
  const verifyFindingFixByComplianceFindingMock = jest.fn();

  const serviceMock: jest.Mocked<SecurityPenetrationTestsService> = {
    createReport: createReportMock,
    listReports: listReportsMock,
    getReport: getReportMock,
    getReportProgress: getReportProgressMock,
    getReportOutput: getReportOutputMock,
    getReportPdf: getReportPdfMock,
    handleWebhook: handleWebhookMock,
    verifyFindingFix: verifyFindingFixMock,
    verifyFindingFixByComplianceFinding: verifyFindingFixByComplianceFindingMock,
  } as unknown as jest.Mocked<SecurityPenetrationTestsService>;

  const controller = new SecurityPenetrationTestsController(serviceMock);

  const fakeAuthContext = {
    organizationId: 'org_123',
    authType: 'session',
    isApiKey: false,
    isPlatformAdmin: false,
    userId: 'usr_1',
    userEmail: 'initiator@example.com',
  } as any;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lists reports for the organization', async () => {
    const expectedReports = [{ id: 'run_1', status: 'completed' }];
    listReportsMock.mockResolvedValueOnce(expectedReports);

    const response = await controller.list('org_123');

    expect(listReportsMock).toHaveBeenCalledWith('org_123');
    expect(response).toEqual(expectedReports);
  });

  it('creates a report, forwarding the payload and initiator email', async () => {
    createReportMock.mockResolvedValueOnce({
      id: 'run_1',
      status: 'provisioning',
    });
    const body = {
      targetUrl: 'https://app.example.com',
      repoUrl: 'https://github.com/org/repo',
    } as any;

    await controller.create('org_123', fakeAuthContext, body);

    expect(createReportMock).toHaveBeenCalledWith(
      'org_123',
      body,
      'initiator@example.com',
    );
  });

  it('returns a report by id', async () => {
    const expectedReport = { id: 'run_1', status: 'completed' };
    getReportMock.mockResolvedValueOnce(expectedReport);

    const response = await controller.getById('org_123', 'run_1');

    expect(getReportMock).toHaveBeenCalledWith('org_123', 'run_1');
    expect(response).toEqual(expectedReport);
  });

  it('gets progress for a report', async () => {
    const expectedProgress = {
      status: 'running',
      completedAgents: 1,
      totalAgents: 3,
      elapsedMs: 1000,
    };
    getReportProgressMock.mockResolvedValueOnce(expectedProgress);

    const response = await controller.getProgress('org_123', 'run_1');

    expect(getReportProgressMock).toHaveBeenCalledWith('org_123', 'run_1');
    expect(response).toEqual(expectedProgress);
  });

  it('gets report output with response headers', async () => {
    getReportOutputMock.mockResolvedValueOnce({
      buffer: Buffer.from('markdown report'),
      contentType: 'text/markdown; charset=utf-8',
      contentDisposition: 'inline; filename="run_1.md"',
    });
    const responseMock = { set: jest.fn() };

    const output = await controller.getReport('org_123', 'run_1', responseMock as never);

    expect(getReportOutputMock).toHaveBeenCalledWith('org_123', 'run_1');
    expect(responseMock.set).toHaveBeenCalledWith({
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    expect(output).toBeDefined();
  });

  it('gets pdf output and applies default attachment filename when missing', async () => {
    getReportPdfMock.mockResolvedValueOnce({
      buffer: Buffer.from('pdf'),
      contentType: 'application/pdf',
    });
    const responseMock = { set: jest.fn() };

    const output = await controller.getPdf('org_123', 'run_1', responseMock as never);

    expect(getReportPdfMock).toHaveBeenCalledWith('org_123', 'run_1');
    expect(responseMock.set).toHaveBeenCalledWith({
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="penetration-test-run_1.pdf"',
      'Cache-Control': 'no-store',
    });
    expect(output).toBeDefined();
  });

  it('launches a verification retest for a run finding', async () => {
    verifyFindingFixMock.mockResolvedValueOnce({
      id: 'run_retest',
      status: 'provisioning',
    });

    const response = await controller.verifyFindingFix(
      'org_123',
      fakeAuthContext,
      'run_parent',
      'API-BOLA-01',
      {},
    );

    expect(verifyFindingFixMock).toHaveBeenCalledWith(
      'org_123',
      'run_parent',
      'API-BOLA-01',
      { auth: undefined },
      'initiator@example.com',
    );
    expect(response).toEqual({ id: 'run_retest', status: 'provisioning' });
  });

  it('forwards grey-box credentials on verification retests', async () => {
    verifyFindingFixMock.mockResolvedValueOnce({ id: 'run_retest' });
    const auth = {
      type: 'api-login',
      username: 'tester@example.com',
      password: 'secret',
    } as any;

    await controller.verifyFindingFix(
      'org_123',
      fakeAuthContext,
      'run_parent',
      'API-BOLA-01',
      { auth },
    );

    expect(verifyFindingFixMock).toHaveBeenCalledWith(
      'org_123',
      'run_parent',
      'API-BOLA-01',
      { auth },
      'initiator@example.com',
    );
  });

  it('launches a verification retest from a compliance finding', async () => {
    verifyFindingFixByComplianceFindingMock.mockResolvedValueOnce({
      id: 'run_retest',
    });

    const response = await controller.verifyFixByComplianceFinding(
      'org_123',
      fakeAuthContext,
      'fnd_1',
      {},
    );

    expect(verifyFindingFixByComplianceFindingMock).toHaveBeenCalledWith(
      'org_123',
      'fnd_1',
      { auth: undefined },
      'initiator@example.com',
    );
    expect(response).toEqual({ id: 'run_retest' });
  });

  it('routes webhook payload through validation and service handler', async () => {
    const requestMock = {
      query: { orgId: 'from-query' },
      headers: {},
    } as unknown as ExpressRequest;
    const webhookPayload = { runId: 'run_2', status: 'completed' };
    handleWebhookMock.mockResolvedValueOnce({
      success: true,
      organizationId: 'org_123',
    });

    await controller.handleWebhook(requestMock, webhookPayload);

    expect(handleWebhookMock).toHaveBeenCalledWith(webhookPayload, {
      webhookToken: undefined,
      eventId: undefined,
    });
  });

  it('accepts first query value from array form in webhook extraction', async () => {
    const requestMock = {
      query: { webhookToken: ['query-token', 'ignored'] },
      headers: {},
    } as unknown as ExpressRequest;
    const webhookPayload = { runId: 'run_3', status: 'completed' };
    handleWebhookMock.mockResolvedValueOnce({
      success: true,
      organizationId: 'org_123',
    });

    await controller.handleWebhook(requestMock, webhookPayload);

    expect(handleWebhookMock).toHaveBeenCalledWith(webhookPayload, {
      webhookToken: 'query-token',
      eventId: undefined,
    });
  });

  it('passes webhook token and event id metadata into service handler', async () => {
    const requestMock = {
      query: { webhookToken: 'query-token' },
      headers: { 'x-webhook-id': 'evt_123' },
    } as unknown as ExpressRequest;
    const webhookPayload = { runId: 'run_4', status: 'completed' };
    handleWebhookMock.mockResolvedValueOnce({
      success: true,
      organizationId: 'org_123',
    });

    await controller.handleWebhook(requestMock, webhookPayload);

    expect(handleWebhookMock).toHaveBeenCalledWith(webhookPayload, {
      webhookToken: 'query-token',
      eventId: 'evt_123',
    });
  });
});
