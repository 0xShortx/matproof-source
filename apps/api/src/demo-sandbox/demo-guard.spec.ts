import { matchDemoRule, normalizeApiPath } from './demo-guard.rules';
import { expiredDemoOrgWhere, deleteDemoOrganization } from './demo-sandbox.cleanup';
import { displayNameFromEmail, normalizeLeadEmail } from './demo-sandbox.service';

jest.mock('@matproof/db', () => ({ db: {} }), { virtual: true });
jest.mock('../auth/auth.server', () => ({ auth: {} }));
jest.mock('../audit/audit-retention', () => ({
  archiveAndPurgeAuditLogs: jest.fn().mockResolvedValue({ archived: 0, purged: 0 }),
}));

describe('normalizeApiPath', () => {
  it('strips version prefix, query and trailing slash', () => {
    expect(normalizeApiPath('/v1/integrations/oauth/start?x=1')).toBe('/integrations/oauth/start');
    expect(normalizeApiPath('/v1/policies/')).toBe('/policies');
    expect(normalizeApiPath('/organization')).toBe('/organization');
  });
});

describe('matchDemoRule', () => {
  const blocked: Array<[string, string]> = [
    ['POST', '/v1/integrations/oauth/start'],
    ['POST', '/v1/integrations/connections'],
    ['DELETE', '/v1/integrations/connections/icn_1'],
    ['POST', '/v1/integrations/connections/icn_1/disconnect'],
    ['POST', '/v1/integrations/checks/connections/icn_1/run'],
    ['POST', '/v1/integrations/tasks/tsk_1/run-check'],
    ['POST', '/v1/plan-billing/checkout'],
    ['POST', '/v1/plan-billing/close/request'],
    ['POST', '/v1/pentest-billing/subscribe'],
    ['DELETE', '/v1/organization'],
    ['DELETE', '/v1/organization/erase'],
    ['POST', '/v1/organization/transfer-ownership'],
    ['POST', '/v1/people'],
    ['POST', '/v1/people/bulk'],
    ['GET', '/v1/data-export/organization'],
    ['GET', '/v1/evidence-export/all'],
    ['POST', '/v1/audit-reports/ar_1/export-pdf'],
    ['POST', '/v1/questionnaire/answers/export'],
    ['POST', '/v1/training/send-completion-email'],
    ['POST', '/v1/trust-access/admin/requests/x/approve'],
    ['POST', '/v1/security-penetration-tests'],
    ['POST', '/v1/browserbase/session'],
    ['POST', '/v1/cloud-posture/accounts'],
  ];
  it.each(blocked)('blocks %s %s', (method, url) => {
    expect(matchDemoRule(method, url)?.kind).toBe('block');
  });

  const counted: Array<[string, string]> = [
    ['POST', '/v1/policies/pol_1/ai-chat'],
    ['POST', '/v1/questionnaire/auto-answer'],
    ['POST', '/v1/questionnaire/answer-single'],
  ];
  it.each(counted)('counts %s %s as AI', (method, url) => {
    expect(matchDemoRule(method, url)?.kind).toBe('ai');
  });

  const open: Array<[string, string]> = [
    ['GET', '/v1/integrations/connections'],
    ['GET', '/v1/integrations/checks/connections/icn_1'],
    ['PATCH', '/v1/tasks/tsk_1'],
    ['POST', '/v1/policies/pol_1/publish'],
    ['PATCH', '/v1/organization'],
    ['GET', '/v1/people'],
    ['PATCH', '/v1/people/mem_1'],
    ['POST', '/v1/risks'],
    ['GET', '/v1/data-export/user'],
    ['GET', '/v1/plan-billing/status'],
  ];
  it.each(open)('leaves %s %s open', (method, url) => {
    expect(matchDemoRule(method, url)).toBeNull();
  });
});

describe('expiredDemoOrgWhere', () => {
  it('only matches demo orgs with a past, non-null expiry (never the template)', () => {
    const now = new Date('2026-10-28T00:00:00Z');
    expect(expiredDemoOrgWhere(now)).toEqual({ isDemo: true, demoExpiresAt: { not: null, lt: now } });
  });
});

describe('deleteDemoOrganization', () => {
  function fakeDb(org: { isDemo: boolean; demoExpiresAt: Date | null } | null) {
    const tx = {
      organization: {
        findUnique: jest.fn().mockResolvedValue(org ? { ...org, name: 'x' } : null),
        delete: jest.fn().mockResolvedValue({}),
      },
    };
    return {
      tx,
      db: {
        organization: { findMany: jest.fn(), delete: jest.fn() },
        member: { findMany: jest.fn().mockResolvedValue([{ userId: 'usr_demo' }]) },
        user: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
        $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) => fn(tx)),
      },
    };
  }

  it('deletes an expired sandbox and only demo-domain users without memberships', async () => {
    const { db, tx } = fakeDb({ isDemo: true, demoExpiresAt: new Date('2026-10-01') });
    await expect(deleteDemoOrganization(db as never, 'org_s')).resolves.toEqual({ usersDeleted: 1 });
    expect(tx.organization.delete).toHaveBeenCalledWith({ where: { id: 'org_s' } });
    expect(db.user.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['usr_demo'] }, email: { endsWith: '@demo.matproof.invalid' }, members: { none: {} } },
    });
  });

  it('refuses to delete a non-demo org', async () => {
    const { db, tx } = fakeDb({ isDemo: false, demoExpiresAt: new Date('2026-10-01') });
    await expect(deleteDemoOrganization(db as never, 'org_real')).rejects.toThrow(/refusing/);
    expect(tx.organization.delete).not.toHaveBeenCalled();
  });

  it('refuses to delete the template (no expiry)', async () => {
    const { db, tx } = fakeDb({ isDemo: true, demoExpiresAt: null });
    await expect(deleteDemoOrganization(db as never, 'org_template')).rejects.toThrow(/refusing/);
    expect(tx.organization.delete).not.toHaveBeenCalled();
  });
});

describe('lead email handling', () => {
  it('normalizes and validates', () => {
    expect(normalizeLeadEmail('  Jane.Doe@Acme.com ')).toBe('jane.doe@acme.com');
    expect(normalizeLeadEmail('not-an-email')).toBeNull();
    expect(normalizeLeadEmail('x@demo.matproof.invalid')).toBeNull();
    expect(normalizeLeadEmail('x@foo.invalid')).toBeNull();
  });

  it('derives a display name', () => {
    expect(displayNameFromEmail('jane.doe@acme.com')).toBe('Jane Doe');
    expect(displayNameFromEmail('123@acme.com')).toBe('Demo User');
  });
});
