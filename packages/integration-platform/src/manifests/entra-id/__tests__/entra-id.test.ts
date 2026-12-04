import { afterEach, describe, expect, it } from 'bun:test';
import { runCheck } from '../../../runtime/check-runner';
import type { IntegrationManifest } from '../../../types';
import entraIdManifest from '../index';
import { mfaRegistrationCheck } from '../checks/mfa-registration';

/**
 * The Entra ID integration the customer could not put into operation.
 *
 * Every assertion here stands for one way it failed in the PoC:
 * a connection that dies after an hour, a verdict covering the first 100 users
 * of a larger tenant, a 403 that says nothing, and one finding per user when the
 * report itself was refused.
 */

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

const manifest = entraIdManifest as IntegrationManifest;

function runOptions() {
  return {
    manifest,
    accessToken: 'token',
    credentials: {},
    connectionId: 'con_test',
    organizationId: 'org_test',
  };
}

/** Answer each request by URL substring. `undefined` means 403. */
function serve(routes: Array<{ match: string; body?: unknown; status?: number }>) {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    const route = routes.find((candidate) => url.includes(candidate.match));

    if (!route) {
      return new Response(JSON.stringify({ error: { code: 'unknown', message: url } }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify(route.body ?? {}), {
      status: route.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as unknown as typeof fetch;
}

describe('entra-id manifest', () => {
  it('requests offline_access, or Microsoft issues no refresh token at all', () => {
    if (manifest.auth.type !== 'oauth2') throw new Error('expected an OAuth manifest');
    expect(manifest.auth.config.scopes).toContain('offline_access');
    expect(manifest.auth.config.supportsRefreshToken).toBe(true);
  });

  it('asks only for the scopes its endpoints use', () => {
    if (manifest.auth.type !== 'oauth2') throw new Error('expected an OAuth manifest');
    const scopes = manifest.auth.config.scopes ?? [];

    // Both need tenant-wide admin consent and neither is ever called. Asking
    // for them is what turns a two-endpoint integration into a consent
    // dialogue an administrator refuses.
    expect(scopes).not.toContain('https://graph.microsoft.com/Directory.Read.All');
    expect(scopes).not.toContain('https://graph.microsoft.com/IdentityRiskyUser.Read.All');
  });

  it('never forces the consent prompt, or non-admins can never connect', () => {
    // prompt=consent re-asks for consent on every sign-in, even after the
    // tenant-wide grant. A non-admin then only ever gets "Approval required".
    if (manifest.auth.type !== 'oauth2') throw new Error('expected an OAuth manifest');
    expect(manifest.auth.config.authorizationParams?.prompt).toBeUndefined();
  });
});

describe('entra-id MFA registration check', () => {
  it('follows @odata.nextLink instead of describing the first page as the tenant', async () => {
    const requested: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      requested.push(url);

      if (url.includes('/users') && !url.includes('skiptoken')) {
        return Response.json({
          value: [{ id: 'u1', displayName: 'One', userPrincipalName: 'one@test', accountEnabled: true }],
          '@odata.nextLink': 'https://graph.microsoft.com/v1.0/users?$skiptoken=page2',
        });
      }
      if (url.includes('skiptoken')) {
        return Response.json({
          value: [{ id: 'u2', displayName: 'Two', userPrincipalName: 'two@test', accountEnabled: true }],
        });
      }
      return Response.json({
        value: [
          { id: 'u1', userPrincipalName: 'one@test', userDisplayName: 'One', isMfaRegistered: true, isMfaCapable: true, methodsRegistered: ['push'] },
          { id: 'u2', userPrincipalName: 'two@test', userDisplayName: 'Two', isMfaRegistered: false, isMfaCapable: false, methodsRegistered: [] },
        ],
      });
    }) as unknown as typeof fetch;

    const result = await runCheck(mfaRegistrationCheck, runOptions());

    expect(requested.some((url) => url.includes('skiptoken'))).toBe(true);
    expect(result.result.passingResults).toHaveLength(1);
    expect(result.result.findings).toHaveLength(1);
    expect(result.result.findings[0]!.resourceId).toBe('two@test');
  });

  it('reads the registration report once, not once per user', async () => {
    const reportCalls: string[] = [];
    const users = Array.from({ length: 25 }, (_, index) => ({
      id: `u${index}`,
      displayName: `User ${index}`,
      userPrincipalName: `user${index}@test`,
      accountEnabled: true,
    }));

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('userRegistrationDetails')) {
        reportCalls.push(url);
        return Response.json({
          value: users.map((user) => ({
            id: user.id,
            userPrincipalName: user.userPrincipalName,
            userDisplayName: user.displayName,
            isMfaRegistered: true,
            isMfaCapable: true,
            methodsRegistered: ['push'],
          })),
        });
      }
      return Response.json({ value: users });
    }) as unknown as typeof fetch;

    const result = await runCheck(mfaRegistrationCheck, runOptions());

    expect(reportCalls).toHaveLength(1);
    expect(result.result.passingResults).toHaveLength(25);
  });

  it('reports a refused report once, naming the roles Microsoft accepts', async () => {
    serve([
      {
        match: '/users',
        body: {
          value: Array.from({ length: 12 }, (_, index) => ({
            id: `u${index}`,
            displayName: `User ${index}`,
            userPrincipalName: `user${index}@test`,
            accountEnabled: true,
          })),
        },
      },
      {
        match: 'userRegistrationDetails',
        status: 403,
        body: {
          error: {
            code: 'Authorization_RequestDenied',
            message: 'Insufficient privileges to complete the operation.',
          },
        },
      },
    ]);

    const result = await runCheck(mfaRegistrationCheck, runOptions());

    // One finding, not one per user.
    expect(result.result.findings).toHaveLength(1);
    const finding = result.result.findings[0]!;
    expect(finding.remediation).toContain('Reports Reader');
    // The provider's own words survive as far as the customer.
    expect(finding.description).toContain('Authorization_RequestDenied');
  });
});
