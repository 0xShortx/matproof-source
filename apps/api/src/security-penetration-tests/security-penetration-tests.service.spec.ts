/**
 * Unit tests for SecurityPenetrationTestsService against the Sentinel engine
 * client (Bearer SENTINEL_SHARED_SECRET + X-Tenant-Id, `{ data: ... }`
 * response envelopes). The previous version of this spec targeted the
 * retired MACED provider and silently rotted — keep fixtures in sync with
 * pentest-engine-client.ts zod schemas when they change.
 */
import { ConflictException, HttpException, HttpStatus } from '@nestjs/common';
import { db } from '@matproof/db';
import { createHash } from 'node:crypto';
import type { CreatePenetrationTestDto } from './dto/create-penetration-test.dto';
import { SecurityPenetrationTestsService } from './security-penetration-tests.service';

jest.mock('@matproof/db', () => ({
  db: {
    securityPenetrationTestRun: {
      upsert: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    secret: {
      upsert: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    organization: {
      findUnique: jest.fn(),
    },
    frameworkInstance: {
      count: jest.fn(),
    },
    member: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    finding: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
    },
    correctiveAction: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    auditLog: {
      create: jest.fn(),
    },
    frameworkEditorRequirement: {
      findMany: jest.fn(),
    },
    pentestControlEvidence: {
      upsert: jest.fn(),
    },
    integrationProvider: {
      findUnique: jest.fn(),
    },
    integrationConnection: {
      findFirst: jest.fn(),
    },
  },
}));

type MockedModel = Record<string, jest.Mock>;
type MockDb = Record<string, MockedModel>;

const SENTINEL_BASE = 'https://sentinel.test';

/** Minimal engine run satisfying pentestRunSchema. */
const engineRun = (overrides: Record<string, unknown> = {}) => ({
  id: 'run_123',
  targetUrl: 'https://app.example.com',
  status: 'completed',
  createdAt: '2026-06-01T00:00:00.000Z',
  updatedAt: '2026-06-01T00:00:00.000Z',
  ...overrides,
});

const engineProgress = {
  status: 'completed',
  completedAgents: 8,
  totalAgents: 8,
  elapsedMs: 1000,
};

/** Minimal engine finding satisfying pentestFindingSchema. */
const engineFinding = (overrides: Record<string, unknown> = {}) => ({
  id: 'fid_1',
  externalId: 'API-BOLA-01',
  scanId: 'run_parent',
  agent: 'api',
  severity: 'HIGH',
  title: 'BOLA on /orders',
  description: 'Sequential order ids readable across accounts.',
  affectedAssets: [],
  cvssScore: null,
  cweId: 639,
  evidence: null,
  stepsToReproduce: [],
  remediation: null,
  references: [],
  status: 'CONFIRMED',
  statusChangedAt: null,
  statusChangedNote: null,
  createdAt: 1750000000,
  ...overrides,
});

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

/** Let fire-and-forget webhook side effects settle before asserting. */
const flushAsync = async () => {
  for (let round = 0; round < 4; round += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
};

describe('SecurityPenetrationTestsService', () => {
  const originalFetch = global.fetch;
  const originalEnv = {
    webhookBase: process.env.SECURITY_PENETRATION_TESTS_WEBHOOK_URL,
    sentinelBase: process.env.SENTINEL_API_BASE_URL,
    sentinelSecret: process.env.SENTINEL_SHARED_SECRET,
  };
  const defaultWebhookToken = 'test-webhook-token';
  const defaultWebhookTokenHash = createHash('sha256')
    .update(defaultWebhookToken)
    .digest('hex');
  const fetchMock = jest.fn() as jest.Mock;
  const mockedDb = db as unknown as MockDb;
  let service: SecurityPenetrationTestsService;

  beforeAll(() => {
    process.env.SENTINEL_API_BASE_URL = SENTINEL_BASE;
    process.env.SENTINEL_SHARED_SECRET = 'test-sentinel-secret';
  });

  afterAll(() => {
    process.env.SECURITY_PENETRATION_TESTS_WEBHOOK_URL = originalEnv.webhookBase;
    process.env.SENTINEL_API_BASE_URL = originalEnv.sentinelBase;
    process.env.SENTINEL_SHARED_SECRET = originalEnv.sentinelSecret;
    if (originalFetch) {
      global.fetch = originalFetch;
    }
  });

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.SECURITY_PENETRATION_TESTS_WEBHOOK_URL;

    service = new SecurityPenetrationTestsService({
      getDecryptedCredentials: jest.fn().mockResolvedValue(null),
    } as any);
    // createReport asserts target ownership before it does anything else, and
    // that path calls the engine over fetch. These suites are about webhook
    // handshake and creation, so stand in a verified domain rather than having
    // every test queue an extra engine response — otherwise the ownership call
    // consumes the mocked create response and the assertions read `undefined`.
    // Ownership enforcement itself is covered by its own cases below.
    jest
      .spyOn(service, 'listTargets')
      .mockResolvedValue([{ domain: 'example.com', verified: true }] as never);
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;

    mockedDb.securityPenetrationTestRun.upsert.mockResolvedValue({});
    mockedDb.securityPenetrationTestRun.findUnique.mockResolvedValue({
      id: 'row_123',
      organizationId: 'org_123',
      parentRunId: null,
    });
    // Used by both the create rate-limit guard and the prior-retest guard.
    mockedDb.securityPenetrationTestRun.findFirst.mockResolvedValue(null);
    mockedDb.securityPenetrationTestRun.findMany.mockResolvedValue([
      { providerRunId: 'run_123' },
    ]);
    mockedDb.securityPenetrationTestRun.update.mockResolvedValue({});
    mockedDb.secret.upsert.mockResolvedValue({});
    mockedDb.secret.findUnique.mockResolvedValue({
      id: 'sec_default',
      value: JSON.stringify({
        tokenHash: defaultWebhookTokenHash,
        createdAt: '2026-03-01T00:00:00.000Z',
      }),
    });
    mockedDb.secret.findFirst.mockResolvedValue(null);
    mockedDb.secret.update.mockResolvedValue({});
    // Compliance loop gate: default to a pentest-only org so completed-scan
    // side effects no-op unless a test opts in.
    mockedDb.organization.findUnique.mockResolvedValue({ hasAccess: false });
    mockedDb.frameworkInstance.count.mockResolvedValue(0);
    mockedDb.member.findFirst.mockResolvedValue({ id: 'mem_1', userId: 'usr_1' });
    mockedDb.member.findMany.mockResolvedValue([]);
    mockedDb.finding.findUnique.mockResolvedValue(null);
    mockedDb.finding.findFirst.mockResolvedValue(null);
    mockedDb.finding.update.mockResolvedValue({});
    mockedDb.correctiveAction.findFirst.mockResolvedValue(null);
    mockedDb.correctiveAction.update.mockResolvedValue({});
    mockedDb.auditLog.create.mockResolvedValue({});
    mockedDb.integrationProvider.findUnique.mockResolvedValue(null);
    mockedDb.integrationConnection.findFirst.mockResolvedValue(null);
  });

  // ─── Listing / fetching ──

  it('lists reports via Sentinel with tenant headers and maps them', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ data: { scans: [engineRun()] } }),
    );

    const result = await service.listReports('org_123');

    expect(fetchMock).toHaveBeenCalledWith(
      `${SENTINEL_BASE}/v1/scans`,
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          Authorization: 'Bearer test-sentinel-secret',
          'X-Tenant-Id': 'org_123',
        }),
      }),
    );
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual(
      expect.objectContaining({
        id: 'run_123',
        status: 'completed',
        failedReason: null,
      }),
    );
  });

  it('backfills missing ownership markers for scans Sentinel returns', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        data: { scans: [engineRun(), engineRun({ id: 'run_unmarked' })] },
      }),
    );
    // Local markers only know run_123 — run_unmarked came from the scheduler.
    mockedDb.securityPenetrationTestRun.findMany.mockResolvedValueOnce([
      { providerRunId: 'run_123' },
    ]);

    await service.listReports('org_123');

    expect(mockedDb.securityPenetrationTestRun.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { providerRunId: 'run_unmarked' },
      }),
    );
  });

  it('gets a report by id after asserting ownership', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ data: { ...engineRun(), progress: engineProgress } }),
    );

    const report = await service.getReport('org_123', 'run_123');

    expect(fetchMock).toHaveBeenCalledWith(
      `${SENTINEL_BASE}/v1/scans/run_123`,
      expect.objectContaining({ method: 'GET' }),
    );
    expect(report).toEqual(
      expect.objectContaining({ id: 'run_123', status: 'completed' }),
    );
  });

  it('hides reports owned by another organization', async () => {
    mockedDb.securityPenetrationTestRun.findUnique.mockResolvedValueOnce({
      organizationId: 'org_other',
    });

    await expect(service.getReport('org_123', 'run_123')).rejects.toEqual(
      expect.objectContaining({ status: HttpStatus.NOT_FOUND }),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('maps invalid Sentinel payloads to bad gateway', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ unexpected: true }));

    await expect(service.listReports('org_123')).rejects.toEqual(
      expect.objectContaining({
        status: HttpStatus.BAD_GATEWAY,
        response: {
          error: 'Invalid response received from penetration test engine',
        },
      }),
    );
  });

  // ─── Creation ──

  it('creates a scan with the default Matproof webhook URL and persists the handshake', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        data: {
          ...engineRun({ id: 'run_456', status: 'provisioning' }),
          webhookToken: 'provider-issued-token',
        },
      }),
    );

    const payload: CreatePenetrationTestDto = {
      targetUrl: 'https://app.example.com',
      testMode: true,
    };

    const created = await service.createReport('org_123', payload);

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe(`${SENTINEL_BASE}/v1/scans`);
    const requestBody = JSON.parse(options.body as string) as Record<string, unknown>;
    expect(requestBody.webhookUrl).toBe(
      'https://api.matproof.com/v1/security-penetration-tests/webhook',
    );
    expect(requestBody.targetUrl).toBe(payload.targetUrl);
    expect(requestBody.testMode).toBe(true);
    expect(mockedDb.secret.upsert).toHaveBeenCalledTimes(1);
    expect(mockedDb.securityPenetrationTestRun.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { providerRunId: 'run_456' } }),
    );
    expect(created.id).toBe('run_456');
  });

  it('rejects a second scan within the 30s org-wide guard window', async () => {
    mockedDb.securityPenetrationTestRun.findFirst.mockResolvedValueOnce({
      id: 'row_recent',
      createdAt: new Date(),
    });

    await expect(
      service.createReport('org_123', { targetUrl: 'https://app.example.com' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns 502 when the create response omits the webhook handshake token', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        data: engineRun({ id: 'run_missing_token', status: 'provisioning' }),
      }),
    );

    await expect(
      service.createReport('org_123', { targetUrl: 'https://app.example.com' }),
    ).rejects.toEqual(
      expect.objectContaining({
        status: HttpStatus.BAD_GATEWAY,
        response: {
          error:
            'Penetration test was created at provider but webhook handshake token was missing',
        },
      }),
    );
    expect(mockedDb.secret.upsert).not.toHaveBeenCalled();
    expect(mockedDb.securityPenetrationTestRun.upsert).not.toHaveBeenCalled();
  });

  it('returns 502 when webhook handshake persistence fails after retries', async () => {
    mockedDb.secret.upsert.mockRejectedValue(new Error('db unavailable'));
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        data: {
          ...engineRun({ id: 'run_handshake_retry', status: 'provisioning' }),
          webhookToken: 'provider-issued-token',
        },
      }),
    );

    await expect(
      service.createReport('org_123', { targetUrl: 'https://app.example.com' }),
    ).rejects.toEqual(
      expect.objectContaining({
        status: HttpStatus.BAD_GATEWAY,
        response: {
          error:
            'Penetration test was created at provider but webhook handshake could not be persisted',
        },
      }),
    );
    expect(mockedDb.secret.upsert).toHaveBeenCalledTimes(3);
    expect(mockedDb.securityPenetrationTestRun.upsert).not.toHaveBeenCalled();
  });

  it('returns 502 when ownership persistence fails after retries', async () => {
    mockedDb.securityPenetrationTestRun.upsert.mockRejectedValue(
      new Error('db unavailable'),
    );
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        data: {
          ...engineRun({ id: 'run_ownership_retry', status: 'provisioning' }),
          webhookToken: 'provider-issued-token',
        },
      }),
    );

    await expect(
      service.createReport('org_123', { targetUrl: 'https://app.example.com' }),
    ).rejects.toEqual(
      expect.objectContaining({
        status: HttpStatus.BAD_GATEWAY,
        response: {
          error:
            'Penetration test was created at provider but ownership mapping could not be persisted',
        },
      }),
    );
    expect(mockedDb.securityPenetrationTestRun.upsert).toHaveBeenCalledTimes(3);
  });

  it('rejects relative webhook URLs', async () => {
    await expect(
      service.createReport('org_123', {
        targetUrl: 'https://app.example.com',
        webhookUrl: '/v1/security-penetration-tests/webhook-route',
      }),
    ).rejects.toEqual(
      expect.objectContaining({
        response: expect.objectContaining({
          message: 'webhookUrl must be a valid absolute URL',
        }),
      }),
    );
  });

  // ─── Webhook handling ──

  it('handles a status event keyed by runId', async () => {
    await expect(
      service.handleWebhook(
        { runId: 'run_123', status: 'running' },
        { webhookToken: defaultWebhookToken },
      ),
    ).resolves.toEqual({
      success: true,
      organizationId: 'org_123',
      reportId: 'run_123',
      status: 'running',
      eventType: 'status',
    });
  });

  it('marks webhook events as duplicate when the event id repeats', async () => {
    mockedDb.secret.findUnique.mockResolvedValueOnce({
      id: 'sec_2',
      value: JSON.stringify({
        tokenHash: defaultWebhookTokenHash,
        createdAt: '2026-03-01T00:00:00.000Z',
        lastEventId: 'evt_duplicate',
      }),
    });

    await expect(
      service.handleWebhook(
        { runId: 'run_123', status: 'completed' },
        { webhookToken: defaultWebhookToken, eventId: 'evt_duplicate' },
      ),
    ).resolves.toEqual(
      expect.objectContaining({ duplicate: true, eventType: 'status' }),
    );
  });

  it('rejects webhooks when no ownership mapping or handshake exists', async () => {
    mockedDb.securityPenetrationTestRun.findUnique.mockResolvedValueOnce(null);
    mockedDb.secret.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.handleWebhook(
        { runId: 'run_missing', status: 'completed' },
        { webhookToken: defaultWebhookToken },
      ),
    ).rejects.toThrow(HttpException);
  });

  it('maps a completed payload to a report summary', async () => {
    // Completed events fire async writers; give them clean fetch responses.
    fetchMock.mockResolvedValue(jsonResponse({ data: { findings: [] } }));

    const result = await service.handleWebhook(
      {
        runId: 'run_completed',
        report: {
          markdown: '# Penetration test',
          costUsd: 49.11,
          durationMs: 265000,
          agentCount: 4,
        },
      },
      { webhookToken: defaultWebhookToken },
    );

    expect(result).toEqual({
      success: true,
      organizationId: 'org_123',
      reportId: 'run_completed',
      status: 'completed',
      eventType: 'completed',
      report: {
        costUsd: 49.11,
        durationMs: 265000,
        agentCount: 4,
        hasMarkdown: true,
      },
    });
    await flushAsync();
    // A NORMAL completed scan (no parentRunId) must still run the standard
    // writers — regression guard for the isRetest branch. The compliance
    // loop's org gate being consulted proves it fired.
    expect(mockedDb.organization.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'org_123' } }),
    );
    // ...and must NOT touch corrective actions (that's the retest path).
    expect(mockedDb.correctiveAction.update).not.toHaveBeenCalled();
  });

  it('maps a failed payload to failure details', async () => {
    await expect(
      service.handleWebhook(
        {
          runId: 'run_failed',
          error: 'Workflow exited early',
          failedAt: '2026-06-10T21:30:00Z',
        },
        { webhookToken: defaultWebhookToken },
      ),
    ).resolves.toEqual(
      expect.objectContaining({
        eventType: 'failed',
        failure: {
          error: 'Workflow exited early',
          failedAt: '2026-06-10T21:30:00Z',
        },
      }),
    );
  });

  // ─── Remediation verification (retest) ──

  describe('verifyFindingFix', () => {
    const queueParentLookups = (findingOverrides: Record<string, unknown> = {}) => {
      // 1. GET parent scan, 2. GET parent findings.
      fetchMock.mockResolvedValueOnce(
        jsonResponse({
          data: {
            ...engineRun({ id: 'run_parent' }),
            progress: engineProgress,
          },
        }),
      );
      fetchMock.mockResolvedValueOnce(
        jsonResponse({ data: { findings: [engineFinding(findingOverrides)] } }),
      );
    };

    it('launches a focused read-only retest and stamps the linkage', async () => {
      mockedDb.securityPenetrationTestRun.findUnique.mockResolvedValue({
        id: 'row_parent',
        organizationId: 'org_123',
        parentRunId: null,
      });
      queueParentLookups();
      // 3. POST create retest scan.
      fetchMock.mockResolvedValueOnce(
        jsonResponse({
          data: {
            ...engineRun({ id: 'run_retest', status: 'provisioning' }),
            webhookToken: 'provider-issued-token',
          },
        }),
      );

      const created = await service.verifyFindingFix(
        'org_123',
        'run_parent',
        'API-BOLA-01',
      );

      expect(created.id).toBe('run_retest');
      const createCall = fetchMock.mock.calls.find(
        ([, options]) => options?.method === 'POST',
      );
      const requestBody = JSON.parse(createCall![1].body as string) as Record<
        string,
        unknown
      >;
      expect(requestBody.parentScanId).toBe('run_parent');
      expect(requestBody.retestFindings).toEqual(['API-BOLA-01']);
      expect(requestBody.targetUrl).toBe('https://app.example.com');
      // No credentials supplied → no grey-box consent forwarded.
      expect(requestBody.auth).toBeUndefined();
      expect(requestBody.authenticatedTestingConsent).toBeUndefined();
      // The linkage rides the retried ownership upsert — never a separate
      // after-the-fact update (which could leave a running retest that the
      // webhook treats as a normal scan).
      expect(mockedDb.securityPenetrationTestRun.upsert).toHaveBeenCalledWith({
        where: { providerRunId: 'run_retest' },
        create: {
          organizationId: 'org_123',
          providerRunId: 'run_retest',
          parentRunId: 'row_parent',
          retestFindingExternalIds: ['API-BOLA-01'],
        },
        update: {
          organizationId: 'org_123',
          parentRunId: 'row_parent',
          retestFindingExternalIds: ['API-BOLA-01'],
        },
      });
      expect(mockedDb.securityPenetrationTestRun.update).not.toHaveBeenCalled();
    });

    it('requires re-supplied credentials when the parent scan ran authenticated', async () => {
      mockedDb.securityPenetrationTestRun.findUnique.mockResolvedValue({
        id: 'row_parent',
        organizationId: 'org_123',
        parentRunId: null,
      });
      fetchMock.mockResolvedValueOnce(
        jsonResponse({
          data: {
            ...engineRun({ id: 'run_parent', authenticatedTestingConsent: true }),
            progress: engineProgress,
          },
        }),
      );

      await expect(
        service.verifyFindingFix('org_123', 'run_parent', 'API-BOLA-01'),
      ).rejects.toEqual(
        expect.objectContaining({
          response: expect.objectContaining({
            message: expect.stringContaining('Re-supply login credentials'),
          }),
        }),
      );
      // No retest scan was created at the engine.
      expect(
        fetchMock.mock.calls.find(([, options]) => options?.method === 'POST'),
      ).toBeUndefined();
    });

    it('forces read-only when grey-box credentials are re-supplied', async () => {
      mockedDb.securityPenetrationTestRun.findUnique.mockResolvedValue({
        id: 'row_parent',
        organizationId: 'org_123',
        parentRunId: null,
      });
      queueParentLookups();
      fetchMock.mockResolvedValueOnce(
        jsonResponse({
          data: {
            ...engineRun({ id: 'run_retest', status: 'provisioning' }),
            webhookToken: 'provider-issued-token',
          },
        }),
      );

      await service.verifyFindingFix('org_123', 'run_parent', 'API-BOLA-01', {
        auth: {
          type: 'api-login',
          username: 'tester@example.com',
          password: 'secret',
        } as any,
      });

      const createCall = fetchMock.mock.calls.find(
        ([, options]) => options?.method === 'POST',
      );
      const requestBody = JSON.parse(createCall![1].body as string) as Record<
        string,
        unknown
      >;
      expect(requestBody.authenticatedTestingConsent).toBe(true);
      expect(requestBody.authActiveMode).toBe(false);
      expect(requestBody.auth).toEqual(
        expect.objectContaining({ username: 'tester@example.com' }),
      );
    });

    it('refuses when the finding is already remediated', async () => {
      mockedDb.securityPenetrationTestRun.findUnique.mockResolvedValue({
        id: 'row_parent',
        organizationId: 'org_123',
        parentRunId: null,
      });
      queueParentLookups({ status: 'REMEDIATED' });

      await expect(
        service.verifyFindingFix('org_123', 'run_parent', 'API-BOLA-01'),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('refuses when the parent scan is not completed', async () => {
      mockedDb.securityPenetrationTestRun.findUnique.mockResolvedValue({
        id: 'row_parent',
        organizationId: 'org_123',
        parentRunId: null,
      });
      fetchMock.mockResolvedValueOnce(
        jsonResponse({
          data: {
            ...engineRun({ id: 'run_parent', status: 'running' }),
            progress: { ...engineProgress, status: 'running' },
          },
        }),
      );

      await expect(
        service.verifyFindingFix('org_123', 'run_parent', 'API-BOLA-01'),
      ).rejects.toEqual(
        expect.objectContaining({
          response: expect.objectContaining({
            message: 'Fix verification requires a completed parent scan.',
          }),
        }),
      );
    });

    it('refuses retest-of-a-retest chains', async () => {
      mockedDb.securityPenetrationTestRun.findUnique.mockResolvedValue({
        id: 'row_retest',
        organizationId: 'org_123',
        parentRunId: 'row_parent',
      });

      await expect(
        service.verifyFindingFix('org_123', 'run_retest', 'API-BOLA-01'),
      ).rejects.toEqual(
        expect.objectContaining({
          response: expect.objectContaining({
            message:
              'This run is itself a verification retest. Verify the finding on its original run instead.',
          }),
        }),
      );
    });

    it('refuses while a prior verification retest is still running', async () => {
      mockedDb.securityPenetrationTestRun.findUnique.mockResolvedValue({
        id: 'row_parent',
        organizationId: 'org_123',
        parentRunId: null,
      });
      queueParentLookups();
      mockedDb.securityPenetrationTestRun.findFirst.mockResolvedValueOnce({
        providerRunId: 'run_prior_retest',
      });
      // 3. GET prior retest status — still running.
      fetchMock.mockResolvedValueOnce(
        jsonResponse({
          data: {
            ...engineRun({ id: 'run_prior_retest', status: 'running' }),
            progress: { ...engineProgress, status: 'running' },
          },
        }),
      );

      await expect(
        service.verifyFindingFix('org_123', 'run_parent', 'API-BOLA-01'),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('resolves a compliance finding back to its run for the CAP-side button', async () => {
      mockedDb.finding.findFirst.mockResolvedValueOnce({
        pentestFindingExternalId: 'API-BOLA-01',
        testRun: { providerRunId: 'run_parent' },
      });
      mockedDb.securityPenetrationTestRun.findUnique.mockResolvedValue({
        id: 'row_parent',
        organizationId: 'org_123',
        parentRunId: null,
      });
      queueParentLookups();
      fetchMock.mockResolvedValueOnce(
        jsonResponse({
          data: {
            ...engineRun({ id: 'run_retest', status: 'provisioning' }),
            webhookToken: 'provider-issued-token',
          },
        }),
      );

      const created = await service.verifyFindingFixByComplianceFinding(
        'org_123',
        'fnd_compliance_1',
      );

      expect(created.id).toBe('run_retest');
    });

    it('404s when the compliance finding is not pentest-linked', async () => {
      mockedDb.finding.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.verifyFindingFixByComplianceFinding('org_123', 'fnd_unlinked'),
      ).rejects.toEqual(
        expect.objectContaining({ status: HttpStatus.NOT_FOUND }),
      );
    });
  });

  describe('retest webhook reconciliation', () => {
    const completedRetestPayload = {
      runId: 'run_retest',
      report: {
        markdown: '# Retest',
        costUsd: 1.5,
        durationMs: 60000,
        agentCount: 1,
      },
    };

    const queueRetestRows = () => {
      // 1st findUnique: resolveOrganizationForRun. 2nd: retest marker.
      // 3rd: reconcileRetestOutcome row incl. parentRun relation.
      mockedDb.securityPenetrationTestRun.findUnique
        .mockResolvedValueOnce({ organizationId: 'org_123' })
        .mockResolvedValueOnce({ parentRunId: 'row_parent' })
        .mockResolvedValueOnce({
          id: 'row_retest',
          retestFindingExternalIds: ['API-BOLA-01'],
          parentRun: { id: 'row_parent', providerRunId: 'run_parent' },
        });
    };

    it('verifies the CAP and closes the Finding when the fix holds', async () => {
      queueRetestRows();
      // Engine already reconciled the parent finding to REMEDIATED.
      fetchMock.mockResolvedValueOnce(
        jsonResponse({
          data: { findings: [engineFinding({ status: 'REMEDIATED' })] },
        }),
      );
      mockedDb.finding.findUnique.mockResolvedValueOnce({
        id: 'fnd_1',
        status: 'open',
      });
      mockedDb.correctiveAction.findFirst.mockResolvedValueOnce({
        id: 'cap_1',
        status: 'open',
        verificationNote: null,
      });

      await service.handleWebhook(completedRetestPayload, {
        webhookToken: defaultWebhookToken,
      });
      await flushAsync();

      // Verdicts are read from the PARENT scan's findings.
      expect(fetchMock).toHaveBeenCalledWith(
        `${SENTINEL_BASE}/v1/scans/run_parent/findings`,
        expect.objectContaining({ method: 'GET' }),
      );
      // The compliance Finding is keyed on the PARENT run row, not the retest.
      expect(mockedDb.finding.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            testRunId_pentestFindingExternalId: {
              testRunId: 'row_parent',
              pentestFindingExternalId: 'API-BOLA-01',
            },
          },
        }),
      );
      expect(mockedDb.finding.update).toHaveBeenCalledWith({
        where: { id: 'fnd_1' },
        data: expect.objectContaining({
          status: 'closed',
          closedAt: expect.any(Date),
          closedById: 'mem_1',
        }),
      });
      expect(mockedDb.correctiveAction.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'cap_1' },
          data: expect.objectContaining({
            status: 'verified',
            verifiedById: 'mem_1',
            verificationNote: expect.stringContaining('run_retest'),
          }),
        }),
      );
      expect(mockedDb.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            entityType: 'corrective_action',
            entityId: 'cap_1',
            data: expect.objectContaining({ action: 'verified_by_retest' }),
          }),
        }),
      );
      // Retests must not run the normal completed-scan writers.
      expect(mockedDb.organization.findUnique).not.toHaveBeenCalled();
      expect(mockedDb.finding.upsert).not.toHaveBeenCalled();
    });

    it('notes a still-reproducing finding without changing CAP status', async () => {
      queueRetestRows();
      fetchMock.mockResolvedValueOnce(
        jsonResponse({
          data: { findings: [engineFinding({ status: 'CONFIRMED' })] },
        }),
      );
      mockedDb.finding.findUnique.mockResolvedValueOnce({
        id: 'fnd_1',
        status: 'open',
      });
      mockedDb.correctiveAction.findFirst.mockResolvedValueOnce({
        id: 'cap_1',
        status: 'in_progress',
        verificationNote: null,
      });

      await service.handleWebhook(completedRetestPayload, {
        webhookToken: defaultWebhookToken,
      });
      await flushAsync();

      expect(mockedDb.finding.update).not.toHaveBeenCalled();
      expect(mockedDb.correctiveAction.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'cap_1' },
          data: {
            verificationNote: expect.stringContaining('still reproduces'),
          },
        }),
      );
      expect(mockedDb.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            data: expect.objectContaining({ action: 'retest_failed' }),
          }),
        }),
      );
    });

    it('is idempotent across webhook redeliveries', async () => {
      queueRetestRows();
      fetchMock.mockResolvedValueOnce(
        jsonResponse({
          data: { findings: [engineFinding({ status: 'REMEDIATED' })] },
        }),
      );
      // Already reconciled on a previous delivery.
      mockedDb.finding.findUnique.mockResolvedValueOnce({
        id: 'fnd_1',
        status: 'closed',
      });
      mockedDb.correctiveAction.findFirst.mockResolvedValueOnce({
        id: 'cap_1',
        status: 'verified',
        verificationNote: 'Verified by retest scan run_retest on 2026-06-11.',
      });

      await service.handleWebhook(completedRetestPayload, {
        webhookToken: defaultWebhookToken,
      });
      await flushAsync();

      expect(mockedDb.finding.update).not.toHaveBeenCalled();
      expect(mockedDb.correctiveAction.update).not.toHaveBeenCalled();
      expect(mockedDb.auditLog.create).not.toHaveBeenCalled();
    });
  });
});
