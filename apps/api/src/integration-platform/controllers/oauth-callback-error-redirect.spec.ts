import { OAuthController } from './oauth.controller';

jest.mock('@matproof/db', () => ({ db: {} }));
// House convention: stub the guard modules. HybridAuthGuard pulls better-auth,
// which ships ESM that ts-jest does not transform.
jest.mock('../../auth/hybrid-auth.guard', () => ({
  HybridAuthGuard: class MockHybridAuthGuard {
    canActivate() {
      return true;
    }
  },
}));
jest.mock('../../auth/permission.guard', () => ({
  PermissionGuard: class MockPermissionGuard {
    canActivate() {
      return true;
    }
  },
}));

/**
 * Cyberfy, 2026-09-25: a non-admin clicked Connect on Entra ID, Microsoft
 * showed "Anforderung ausstehend" (admin approval pending), and "Zurück zur
 * App" sent them to our callback with `error=access_denied` and the `state`.
 * The callback ignored `state` on the error path and redirected to
 * `${APP_URL}/integrations` — a route that does not exist, so they got a 404.
 */
describe('OAuth callback error redirect', () => {
  const APP_URL = 'https://app.matproof.com';
  const ORG = 'org_abc';
  let previousAppUrl: string | undefined;

  beforeAll(() => {
    previousAppUrl = process.env.APP_URL;
    process.env.APP_URL = APP_URL;
  });
  afterAll(() => {
    process.env.APP_URL = previousAppUrl;
  });

  function setup(stateRow: Record<string, unknown> | null) {
    const oauthStateRepository = {
      findByState: jest.fn().mockResolvedValue(stateRow),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    const controller = new OAuthController(
      oauthStateRepository as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    const res = { redirect: jest.fn() };
    return { controller, res, oauthStateRepository };
  }

  function redirectedTo(res: { redirect: jest.Mock }): URL {
    expect(res.redirect).toHaveBeenCalledTimes(1);
    return new URL(res.redirect.mock.calls[0][0]);
  }

  it('returns to the org integrations page when the state is known', async () => {
    const { controller, res, oauthStateRepository } = setup({
      state: 's1',
      providerSlug: 'entra-id',
      organizationId: ORG,
      redirectUrl: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    await controller.oauthCallback(
      {
        state: 's1',
        error: 'access_denied',
        error_description: 'AADSTS65004: User declined to consent',
      } as never,
      res as never,
    );

    const url = redirectedTo(res);
    expect(url.pathname).toBe(`/${ORG}/integrations`);
    expect(url.searchParams.get('provider')).toBe('entra-id');
    expect(url.searchParams.get('error')).toBe('access_denied');
    expect(url.searchParams.get('error_description')).toMatch(/admin/i);
    expect(oauthStateRepository.delete).toHaveBeenCalledWith('s1');
  });

  it('keeps the provider description for non-Microsoft providers', async () => {
    const { controller, res } = setup({
      state: 's2',
      providerSlug: 'github',
      organizationId: ORG,
      redirectUrl: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    await controller.oauthCallback(
      {
        state: 's2',
        error: 'access_denied',
        error_description: 'The user has denied your application access.',
      } as never,
      res as never,
    );

    expect(redirectedTo(res).searchParams.get('error_description')).toBe(
      'The user has denied your application access.',
    );
  });

  it('never redirects to the org-less /integrations route', async () => {
    const { controller, res } = setup(null);

    await controller.oauthCallback(
      { error: 'access_denied' } as never,
      res as never,
    );

    const url = redirectedTo(res);
    expect(url.origin).toBe(APP_URL);
    expect(url.pathname).not.toBe('/integrations');
  });
});
