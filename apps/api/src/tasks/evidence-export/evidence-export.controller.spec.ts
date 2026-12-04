// The controller imports the auth guards, which pull in better-auth's ESM
// build. Jest cannot parse it, and none of it is under test here.
jest.mock('../../auth/hybrid-auth.guard', () => ({ HybridAuthGuard: class {} }));
jest.mock('../../auth/role-validator.guard', () => ({
  RequireRoles: () => class {},
}));
jest.mock('../../trigger/tasks/build-evidence-bundle', () => ({
  buildEvidenceBundleTask: { trigger: jest.fn().mockResolvedValue({ id: 'run_1' }) },
}));

import { PassThrough } from 'node:stream';
import { BadRequestException } from '@nestjs/common';
import type { Response } from 'express';
import type { AuthContext } from '../../auth/types';
import { buildEvidenceBundleTask } from '../../trigger/tasks/build-evidence-bundle';
import { AuditorEvidenceExportController } from './evidence-export.controller';

const trigger = buildEvidenceBundleTask.trigger as unknown as jest.Mock;

/**
 * These exist because of a live 500.
 *
 * The auditor export took the caller's identity with `@UserId()`, typed as
 * `string | undefined`. That decorator does not return undefined for an
 * API-key request — it *throws*:
 *
 *   Error: User ID is not available for API key authentication
 *
 * So every API-key caller got a 500 on an endpoint that had worked for
 * months. `@AuthContext()` is safe for both auth types and carries the email
 * directly, which is what the queued path actually needs.
 */
describe('AuditorEvidenceExportController.exportAllEvidence', () => {
  let controller: AuditorEvidenceExportController;
  let exportOrganizationEvidenceZip: jest.Mock;
  let route: jest.Mock;
  let recipientEmail: jest.Mock;
  let res: Response & { statusCode?: number; body?: unknown };
  let headers: Record<string, string>;

  const apiKeyAuth: AuthContext = {
    organizationId: 'org_1',
    authType: 'api-key',
    isApiKey: true,
    isPlatformAdmin: false,
    locale: 'en',
  } as AuthContext;

  const sessionAuth: AuthContext = {
    organizationId: 'org_1',
    authType: 'session',
    isApiKey: false,
    isPlatformAdmin: false,
    userId: 'usr_1',
    userEmail: 'auditor@example.test',
    locale: 'en',
  } as AuthContext;

  beforeEach(() => {
    jest.clearAllMocks();

    exportOrganizationEvidenceZip = jest.fn().mockResolvedValue({
      zipPath: __filename,
      zipBytes: 10,
      filename: 'acme.zip',
      mimeType: 'application/zip',
      bundleDigest: `sha256:${'a'.repeat(64)}`,
      dispose: jest.fn().mockResolvedValue(undefined),
    });
    route = jest.fn().mockResolvedValue({ mode: 'sync', predictedBytes: 1 });
    recipientEmail = jest.fn().mockResolvedValue(null);

    controller = new AuditorEvidenceExportController(
      { exportOrganizationEvidenceZip } as never,
      { route, recipientEmail } as never,
    );

    // A real writable: the sync path pipes the ZIP into the response, and
    // `pipeline` never settles against a stub.
    const sink = new PassThrough();
    sink.resume();
    headers = {};
    res = Object.assign(sink, {
      setHeader(k: string, v: string) {
        headers[k] = v;
      },
      status(code: number) {
        (res as { statusCode?: number }).statusCode = code;
        return res;
      },
      json(body: unknown) {
        (res as { body?: unknown }).body = body;
        return res;
      },
    }) as unknown as Response & { statusCode?: number; body?: unknown };
  });

  it('serves an API-key caller instead of throwing on a missing user id', async () => {
    // The regression: this used to raise before the handler body ran at all.
    await expect(
      controller.exportAllEvidence('org_1', apiKeyAuth, 'false', res),
    ).resolves.not.toThrow();

    expect(exportOrganizationEvidenceZip).toHaveBeenCalledWith('org_1', {
      includeRawJson: false,
    });
  });

  it('serves a session caller the same way when the export is small', async () => {
    await controller.exportAllEvidence('org_1', sessionAuth, 'false', res);

    expect(exportOrganizationEvidenceZip).toHaveBeenCalled();
    expect(trigger).not.toHaveBeenCalled();
    expect(headers['X-Matproof-Bundle-Digest']).toMatch(/^sha256:/);
  });

  it('queues a large export to the address on the session', async () => {
    route.mockResolvedValue({ mode: 'async', predictedBytes: 999 });

    await controller.exportAllEvidence('org_1', sessionAuth, 'true', res);

    expect(trigger).toHaveBeenCalledWith({
      organizationId: 'org_1',
      recipientEmail: 'auditor@example.test',
      includeRawJson: true,
    });
    expect(res.statusCode).toBe(202);
    expect(exportOrganizationEvidenceZip).not.toHaveBeenCalled();
  });

  it('tells an API-key caller plainly when a large export has nobody to email', async () => {
    route.mockResolvedValue({ mode: 'async', predictedBytes: 999 });

    await expect(
      controller.exportAllEvidence('org_1', apiKeyAuth, 'false', res),
    ).rejects.toThrow(BadRequestException);

    // Better a clear 400 than a queued job whose result nobody receives.
    expect(trigger).not.toHaveBeenCalled();
  });

  it('falls back to a database lookup when the session carries no email', async () => {
    route.mockResolvedValue({ mode: 'async', predictedBytes: 999 });
    recipientEmail.mockResolvedValue('looked-up@example.test');

    await controller.exportAllEvidence(
      'org_1',
      { ...sessionAuth, userEmail: undefined } as AuthContext,
      'false',
      res,
    );

    expect(trigger).toHaveBeenCalledWith(
      expect.objectContaining({ recipientEmail: 'looked-up@example.test' }),
    );
  });
});
