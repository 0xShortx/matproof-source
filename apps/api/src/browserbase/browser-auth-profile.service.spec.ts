const mockDb = {
  browserAuthProfile: {
    upsert: jest.fn(),
    findMany: jest.fn(),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    count: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  browserbaseContext: {
    findUnique: jest.fn(),
  },
  pendingBrowserContext: {
    deleteMany: jest.fn(),
  },
};

const mockDeleteContext = jest.fn();

jest.mock('@matproof/db', () => ({ db: mockDb }));
jest.mock('./browserbase-context-api', () => ({
  deleteBrowserbaseContext: (...args: unknown[]) => mockDeleteContext(...args),
}));

import { BadRequestException, NotFoundException } from '@nestjs/common';
import { BrowserAuthProfileService } from './browser-auth-profile.service';

const ORG = 'org_alpha';
const OTHER_ORG = 'org_beta';

describe('BrowserAuthProfileService', () => {
  let service: BrowserAuthProfileService;

  beforeEach(() => {
    jest.clearAllMocks();
    // Default: no existing connection and no shared org context, so the
    // pre-existing cases exercise the create path unchanged.
    mockDb.browserAuthProfile.findUnique.mockResolvedValue(null);
    mockDb.browserAuthProfile.count.mockResolvedValue(0);
    mockDb.browserbaseContext.findUnique.mockResolvedValue(null);
    mockDb.pendingBrowserContext.deleteMany.mockResolvedValue({ count: 0 });
    service = new BrowserAuthProfileService();
  });

  describe('upsertProfile', () => {
    it('derives the normalized hostname and identity from the URL', async () => {
      mockDb.browserAuthProfile.upsert.mockResolvedValue({ id: 'bap_1' });

      await service.upsertProfile({
        organizationId: ORG,
        url: 'https://Console.AWS.amazon.com:443/iam?tab=users',
        contextId: 'ctx_1',
        loginIdentity: '  Malte@Example.com ',
      });

      const arg = mockDb.browserAuthProfile.upsert.mock.calls[0][0];
      expect(arg.where.organizationId_hostname_loginIdentity).toEqual({
        organizationId: ORG,
        hostname: 'console.aws.amazon.com',
        loginIdentity: 'malte@example.com',
      });
    });

    it('falls back to the hostname as display name', async () => {
      mockDb.browserAuthProfile.upsert.mockResolvedValue({ id: 'bap_1' });

      await service.upsertProfile({
        organizationId: ORG,
        url: 'https://vanta.example.com/login',
        contextId: 'ctx_1',
      });

      expect(
        mockDb.browserAuthProfile.upsert.mock.calls[0][0].create.displayName,
      ).toBe('vanta.example.com');
    });

    // A reconnect must update in place: the unique constraint would reject an
    // insert, and any automation bound to this profile has to follow the new
    // session rather than keep pointing at a dead context.
    it('repoints an existing connection at the new context and clears the block', async () => {
      mockDb.browserAuthProfile.upsert.mockResolvedValue({ id: 'bap_1' });

      await service.upsertProfile({
        organizationId: ORG,
        url: 'https://vanta.example.com/login',
        contextId: 'ctx_new',
      });

      const update = mockDb.browserAuthProfile.upsert.mock.calls[0][0].update;
      expect(update.contextId).toBe('ctx_new');
      expect(update.status).toBe('unverified');
      expect(update.blockedReason).toBeNull();
    });

    it('rejects a non-URL rather than storing a junk identity key', async () => {
      await expect(
        service.upsertProfile({
          organizationId: ORG,
          url: 'console.aws.amazon.com',
          contextId: 'ctx_1',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockDb.browserAuthProfile.upsert).not.toHaveBeenCalled();
    });

    it('never writes a credential-shaped field', async () => {
      mockDb.browserAuthProfile.upsert.mockResolvedValue({ id: 'bap_1' });

      await service.upsertProfile({
        organizationId: ORG,
        url: 'https://vanta.example.com/login',
        contextId: 'ctx_1',
        loginIdentity: 'malte@example.com',
      });

      // Phase 1 is session-only: the cookie jar is the secret, and it lives in
      // Browserbase. Nothing password-shaped may reach our database.
      const written = JSON.stringify(
        mockDb.browserAuthProfile.upsert.mock.calls[0][0],
      );
      for (const forbidden of ['password', 'totp', 'secret', 'credential']) {
        expect(written.toLowerCase()).not.toContain(forbidden);
      }
    });
  });

  describe('org scoping', () => {
    it('getProfile refuses a profile belonging to another org', async () => {
      mockDb.browserAuthProfile.findFirst.mockResolvedValue(null);

      await expect(
        service.getProfile(OTHER_ORG, 'bap_1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockDb.browserAuthProfile.findFirst).toHaveBeenCalledWith({
        where: { id: 'bap_1', organizationId: OTHER_ORG },
      });
    });

    it('findProfileForUrl scopes by org and hostname', async () => {
      mockDb.browserAuthProfile.findFirst.mockResolvedValue(null);

      await service.findProfileForUrl(ORG, 'https://vanta.example.com/reports');

      expect(
        mockDb.browserAuthProfile.findFirst.mock.calls[0][0].where,
      ).toEqual({ organizationId: ORG, hostname: 'vanta.example.com' });
    });

    it('deleteProfile checks ownership before deleting', async () => {
      mockDb.browserAuthProfile.findFirst.mockResolvedValue(null);

      await expect(
        service.deleteProfile(OTHER_ORG, 'bap_1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockDb.browserAuthProfile.delete).not.toHaveBeenCalled();
    });
  });

  describe('recordSignInOutcome', () => {
    beforeEach(() => {
      mockDb.browserAuthProfile.findFirst.mockResolvedValue({ id: 'bap_1' });
      mockDb.browserAuthProfile.update.mockResolvedValue({ id: 'bap_1' });
    });

    it('stamps verification and clears the block when marking verified', async () => {
      await service.markVerified(
        ORG,
        'bap_1',
        'https://vanta.example.com/home',
      );

      const data = mockDb.browserAuthProfile.update.mock.calls[0][0].data;
      expect(data.status).toBe('verified');
      expect(data.lastSignInOutcome).toBe('logged_in');
      expect(data.lastVerifiedAt).toBeInstanceOf(Date);
      expect(data.blockedReason).toBeNull();
      expect(data.lastAuthCheckUrl).toBe('https://vanta.example.com/home');
    });

    it('does not stamp lastVerifiedAt for a non-verified outcome', async () => {
      await service.markNeedsReauth(ORG, 'bap_1', 'redirected to login');

      const data = mockDb.browserAuthProfile.update.mock.calls[0][0].data;
      expect(data.status).toBe('needs_reauth');
      expect(data.lastVerifiedAt).toBeUndefined();
      expect(data.lastSignInDetail).toBe('redirected to login');
    });

    it('refuses to record against another org’s profile', async () => {
      mockDb.browserAuthProfile.findFirst.mockResolvedValue(null);

      await expect(
        service.recordSignInOutcome({
          organizationId: OTHER_ORG,
          profileId: 'bap_1',
          outcome: 'logged_in',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockDb.browserAuthProfile.update).not.toHaveBeenCalled();
    });
  });
});

describe('BrowserAuthProfileService — revoking on disconnect', () => {
  let service: BrowserAuthProfileService;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb.browserAuthProfile.findUnique.mockResolvedValue(null);
    mockDb.browserAuthProfile.count.mockResolvedValue(0);
    mockDb.browserbaseContext.findUnique.mockResolvedValue(null);
    mockDb.pendingBrowserContext.deleteMany.mockResolvedValue({ count: 0 });
    service = new BrowserAuthProfileService();
  });

  const profile = { id: 'bap_1', organizationId: ORG, contextId: 'ctx_own' };

  it('deletes the context, because the cookie jar IS the credential', async () => {
    // Deleting only the row left the customer signed in at the vendor while the
    // UI reported "disconnected".
    mockDb.browserAuthProfile.findFirst.mockResolvedValue(profile);
    mockDb.browserAuthProfile.delete.mockResolvedValue(profile);

    await service.deleteProfile(ORG, 'bap_1');

    expect(mockDeleteContext).toHaveBeenCalledWith('ctx_own');
  });

  it('NEVER deletes the shared organisation context', async () => {
    // Connections made before per-connect contexts all point at the org jar.
    // Deleting it because one vendor was removed would sign the customer out of
    // every other vendor at once.
    mockDb.browserAuthProfile.findFirst.mockResolvedValue(profile);
    mockDb.browserAuthProfile.delete.mockResolvedValue(profile);
    mockDb.browserbaseContext.findUnique.mockResolvedValue({
      contextId: 'ctx_own',
    });

    await service.deleteProfile(ORG, 'bap_1');

    expect(mockDeleteContext).not.toHaveBeenCalled();
  });

  it('keeps a context another connection still points at', async () => {
    mockDb.browserAuthProfile.findFirst.mockResolvedValue(profile);
    mockDb.browserAuthProfile.delete.mockResolvedValue(profile);
    mockDb.browserAuthProfile.count.mockResolvedValue(1);

    await service.deleteProfile(ORG, 'bap_1');

    expect(mockDeleteContext).not.toHaveBeenCalled();
  });

  it('still reports success if revoking fails — the row is already gone', async () => {
    // Failing the request would tell the customer the disconnect did not happen
    // when the visible half did.
    mockDb.browserAuthProfile.findFirst.mockResolvedValue(profile);
    mockDb.browserAuthProfile.delete.mockResolvedValue(profile);
    mockDeleteContext.mockRejectedValue(new Error('browserbase down'));

    await expect(service.deleteProfile(ORG, 'bap_1')).resolves.toEqual({
      success: true,
    });
  });

  it('revokes the superseded context when a connection is reconnected', async () => {
    // Otherwise every reconnect leaks a live vendor session, invisibly.
    mockDb.browserAuthProfile.findUnique.mockResolvedValue({
      contextId: 'ctx_old',
    });
    mockDb.browserAuthProfile.upsert.mockResolvedValue({ id: 'bap_1' });

    await service.upsertProfile({
      organizationId: ORG,
      url: 'https://console.hetzner.cloud',
      contextId: 'ctx_new',
    });

    expect(mockDeleteContext).toHaveBeenCalledWith('ctx_old');
  });

  it('does not revoke when a reconnect reuses the same context', async () => {
    mockDb.browserAuthProfile.findUnique.mockResolvedValue({
      contextId: 'ctx_same',
    });
    mockDb.browserAuthProfile.upsert.mockResolvedValue({ id: 'bap_1' });

    await service.upsertProfile({
      organizationId: ORG,
      url: 'https://console.hetzner.cloud',
      contextId: 'ctx_same',
    });

    expect(mockDeleteContext).not.toHaveBeenCalled();
  });
});

describe('BrowserAuthProfileService — pending context bookkeeping', () => {
  let service: BrowserAuthProfileService;

  beforeEach(() => {
    jest.clearAllMocks();
    mockDb.browserAuthProfile.findUnique.mockResolvedValue(null);
    mockDb.browserAuthProfile.count.mockResolvedValue(0);
    mockDb.browserbaseContext.findUnique.mockResolvedValue(null);
    mockDb.pendingBrowserContext.deleteMany.mockResolvedValue({ count: 1 });
    mockDb.browserAuthProfile.upsert.mockResolvedValue({ id: 'bap_1' });
    service = new BrowserAuthProfileService();
  });

  it('clears the pending row once a context is bound, so the sweep cannot reclaim it', async () => {
    // The sweep revokes unbound contexts. If binding did not clear the row, a
    // saved, working connection would have its cookie jar deleted out from under
    // it two hours later.
    await service.upsertProfile({
      organizationId: ORG,
      url: 'https://console.hetzner.cloud',
      contextId: 'ctx_bound',
    });

    expect(mockDb.pendingBrowserContext.deleteMany).toHaveBeenCalledWith({
      where: { contextId: 'ctx_bound' },
    });
  });

  it('still saves if clearing the pending row fails', async () => {
    // Bookkeeping must not be able to fail the customer's save. That is safe
    // only because the sweep independently re-checks BrowserAuthProfile before
    // revoking anything — without that check, a failed delete here would mean a
    // working connection loses its cookie jar two hours later.
    mockDb.pendingBrowserContext.deleteMany.mockRejectedValue(
      new Error('db blip'),
    );

    await expect(
      service.upsertProfile({
        organizationId: ORG,
        url: 'https://console.hetzner.cloud',
        contextId: 'ctx_bound',
      }),
    ).resolves.toEqual({ id: 'bap_1' });
  });
});
