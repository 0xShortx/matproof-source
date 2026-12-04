import { afterEach, describe, expect, it } from 'bun:test';
import { runCheck } from '../../../runtime/check-runner';
import type { IntegrationManifest } from '../../../types';
import microsoft365Manifest from '../index';
import {
  adminMfaCheck,
  guestAccessCheck,
  legacyAuthBlockedCheck,
  mfaAllUsersCheck,
} from '../checks/secure-score-identity';

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

const manifest = microsoft365Manifest as IntegrationManifest;

function runOptions() {
  return {
    manifest,
    accessToken: 'token',
    credentials: {},
    connectionId: 'con_test',
    organizationId: 'org_test',
  };
}

function serveSecureScore(opts: { status?: number } = {}) {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (opts.status) {
      return Response.json({ error: { code: 'Forbidden' } }, { status: opts.status });
    }
    if (url.includes('secureScoreControlProfiles')) {
      return Response.json({
        value: [
          { id: 'MFARegistrationV2', title: 'Ensure all users can complete MFA', maxScore: 9 },
          { id: 'AdminMFAV2', title: 'Require MFA for administrative roles', maxScore: 10 },
          { id: 'BlockLegacyAuthentication', title: 'Block legacy authentication', maxScore: 8 },
          { id: 'aad_guest_restrict', title: 'Restrict guest user access', maxScore: 2 },
        ],
      });
    }
    if (url.includes('secureScores')) {
      return Response.json({
        value: [
          {
            id: 'score1',
            createdDateTime: '2026-10-27T00:00:00Z',
            controlScores: [
              { controlName: 'MFARegistrationV2', score: 9 },
              { controlName: 'AdminMFAV2', score: 4 },
              { controlName: 'aad_guest_restrict', scoreInPercentage: 100 },
            ],
          },
        ],
      });
    }
    return Response.json({}, { status: 404 });
  }) as unknown as typeof fetch;
}

describe('microsoft-365 secure score identity checks', () => {
  it('uses only scopes the manifest already requests (no new admin consent)', () => {
    if (manifest.auth.type !== 'oauth2') throw new Error('expected OAuth');
    expect(manifest.auth.config.scopes).toEqual([
      'offline_access',
      'https://graph.microsoft.com/DeviceManagementConfiguration.Read.All',
      'https://graph.microsoft.com/InformationProtection.Read.All',
      'https://graph.microsoft.com/SecurityEvents.Read.All',
    ]);
    expect(manifest.checks?.map((c) => c.id)).toEqual([
      'device_compliance',
      'mfa_all_users',
      'admin_mfa',
      'legacy_auth_blocked',
      'guest_access',
    ]);
  });

  it('passes a control with full points', async () => {
    serveSecureScore();
    const result = await runCheck(mfaAllUsersCheck, runOptions());
    expect(result.result.passingResults).toHaveLength(1);
    expect(result.result.findings).toHaveLength(0);
  });

  it('fails a control with partial points', async () => {
    serveSecureScore();
    const result = await runCheck(adminMfaCheck, runOptions());
    expect(result.result.findings).toHaveLength(1);
    expect(result.result.findings[0]!.resourceId).toBe('AdminMFAV2');
  });

  it('matches guest controls by title and reads scoreInPercentage', async () => {
    serveSecureScore();
    const result = await runCheck(guestAccessCheck, runOptions());
    expect(result.result.passingResults).toHaveLength(1);
  });

  it('records nothing (inconclusive) when the tenant score lacks the control', async () => {
    serveSecureScore();
    const result = await runCheck(legacyAuthBlockedCheck, runOptions());
    expect(result.result.findings).toHaveLength(0);
    expect(result.result.passingResults).toHaveLength(0);
    expect(result.status).toBe('inconclusive');
  });

  it('does not report a failure when Secure Score cannot be read', async () => {
    serveSecureScore({ status: 403 });
    const result = await runCheck(mfaAllUsersCheck, runOptions());
    expect(result.result.findings).toHaveLength(0);
    expect(result.status).toBe('inconclusive');
  });
});
