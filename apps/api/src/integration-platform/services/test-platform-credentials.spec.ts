import { OAuthCredentialsService } from './oauth-credentials.service';

/**
 * Saving platform credentials reports success as soon as the row is written.
 * The Entra ID credentials stored in April 2026 were wrong, the admin screen
 * showed a green tick for four months, and the first person to find out was a
 * customer whose connect attempt died with an opaque 401 — eleven times.
 *
 * The probe asks the provider instead. RFC 6749 §5.2 reserves `invalid_client`
 * for "client authentication failed", so every OTHER error means the provider
 * accepted the credentials and refused the grant. Confirmed against Microsoft
 * on 2026-09-11: a wrong secret answers `invalid_client` / AADSTS7000215, the
 * right one gets as far as `invalid_grant` / AADSTS53003.
 */

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

function serviceWith(credentials: { clientId: string; clientSecret: string } | null) {
  const platformCredentialRepository = {
    findActiveByProviderSlug: jest
      .fn()
      .mockResolvedValue(credentials ? { encryptedClientId: {}, encryptedClientSecret: {}, customScopes: [] } : null),
  };
  const credentialVaultService = {
    decrypt: jest
      .fn()
      .mockResolvedValueOnce(credentials?.clientId ?? '')
      .mockResolvedValueOnce(credentials?.clientSecret ?? ''),
  };

  return new OAuthCredentialsService(
    { findActiveByProviderAndOrg: jest.fn().mockResolvedValue(null) } as never,
    platformCredentialRepository as never,
    credentialVaultService as never,
  );
}

function answerWith(status: number, body: unknown) {
  globalThis.fetch = jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  }) as unknown as typeof fetch;
}

describe('testPlatformCredentials', () => {
  it('calls a wrong secret wrong, and says why in words an admin can act on', async () => {
    const service = serviceWith({ clientId: 'id', clientSecret: 'wrong' });
    answerWith(401, {
      error: 'invalid_client',
      error_description:
        "AADSTS7000215: Invalid client secret provided. Ensure the secret being sent in the request is the client secret value.",
    });

    const result = await service.testPlatformCredentials('entra-id');

    expect(result.tested).toBe(true);
    expect(result.valid).toBe(false);
    expect(result.providerError).toBe('AADSTS7000215');
    expect(result.message).toContain('secret ID instead of the secret value');
  });

  it('treats any other provider error as "credentials accepted, grant refused"', async () => {
    const service = serviceWith({ clientId: 'id', clientSecret: 'right' });
    answerWith(400, {
      error: 'invalid_grant',
      error_description: 'AADSTS53003: Access has been blocked by Conditional Access policies.',
    });

    const result = await service.testPlatformCredentials('entra-id');

    // The grant is refused, the CLIENT is not. That is the distinction that
    // matters, and getting it backwards would flag every working setup as broken.
    expect(result.valid).toBe(true);
    expect(result.providerError).toBe('AADSTS53003');
  });

  it('accepts an issued token', async () => {
    const service = serviceWith({ clientId: 'id', clientSecret: 'right' });
    answerWith(200, { access_token: 'tok', token_type: 'Bearer' });

    const result = await service.testPlatformCredentials('entra-id');

    expect(result.valid).toBe(true);
  });

  it('does not claim a verdict when nothing is stored', async () => {
    const service = serviceWith(null);

    const result = await service.testPlatformCredentials('entra-id');

    expect(result.tested).toBe(false);
    expect(result.valid).toBe(false);
    expect(result.message).toContain('No platform credentials');
  });

  it('does not claim a verdict when the provider is unreachable', async () => {
    const service = serviceWith({ clientId: 'id', clientSecret: 'right' });
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('ENOTFOUND')) as unknown as typeof fetch;

    const result = await service.testPlatformCredentials('entra-id');

    // An unreachable provider is not a wrong secret. Reporting it as one would
    // send an admin rotating a credential that was never the problem.
    expect(result.tested).toBe(false);
    expect(result.message).toContain('ENOTFOUND');
  });
});
