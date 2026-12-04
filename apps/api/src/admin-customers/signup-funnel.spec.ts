import {
  buildFunnelPeople,
  computeSignupFunnel,
  funnelDataSince,
  isInternalEmail,
  SELF_SERVE_LAUNCH,
  type FunnelOrgInput,
} from './signup-funnel';

const NOW = new Date('2026-11-20T12:00:00Z');
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 24 * 60 * 60 * 1000);

const org = (over: Partial<FunnelOrgInput> = {}): FunnelOrgInput => ({
  id: 'org_1',
  name: 'Acme GmbH',
  isDemo: false,
  checkoutStartedAt: null,
  cardAdded: false,
  integrationConnected: false,
  ...over,
});

describe('isInternalEmail', () => {
  it.each(['malte@matproof.com', 'x@mail.matproof.com', 'MALTE@example.com', 'lena.fischer.51a0f161@demo.matproof.invalid'])('drops %s', (e) =>
    expect(isInternalEmail(e)).toBe(true),
  );
  it.each(['a@acme.de', 'a@notmatproof.com', 'a@example.com'])('keeps %s', (e) =>
    expect(isInternalEmail(e)).toBe(false),
  );
});

describe('buildFunnelPeople', () => {
  it('merges a website email and the account with the same address', () => {
    const people = buildFunnelPeople(
      [{ email: 'Anna@Acme.de ', createdAt: daysAgo(3) }],
      [{ email: 'anna@acme.de', createdAt: daysAgo(2), orgs: [org()] }],
    );
    expect(people).toHaveLength(1);
    expect(people[0]).toMatchObject({
      email: 'anna@acme.de',
      fromWebsite: true,
      reached: 'setup',
      orgName: 'Acme GmbH',
    });
    expect(people[0].firstSeenAt).toEqual(daysAgo(3));
  });

  it('a website email alone stops at the first step', () => {
    const [p] = buildFunnelPeople([{ email: 'b@b.de', createdAt: daysAgo(1) }], []);
    expect(p.reached).toBe('websiteEmail');
    expect(p.steps.account).toBe(false);
  });

  it('never counts a demo sandbox org as setup, checkout, card or integration', () => {
    const [p] = buildFunnelPeople(
      [],
      [
        {
          email: 'c@c.de',
          createdAt: daysAgo(1),
          orgs: [org({ isDemo: true, checkoutStartedAt: daysAgo(1), cardAdded: true, integrationConnected: true })],
        },
      ],
    );
    expect(p.steps).toMatchObject({ account: true, setup: false, checkout: false, card: false, integration: false });
    expect(p.reached).toBe('account');
  });

  it('treats a card as proof of checkout for orgs from before checkoutStartedAt existed', () => {
    const [p] = buildFunnelPeople([], [{ email: 'd@d.de', createdAt: daysAgo(1), orgs: [org({ cardAdded: true })] }]);
    expect(p.steps.checkout).toBe(true);
    expect(p.reached).toBe('card');
  });

  it('drops internal addresses', () => {
    expect(
      buildFunnelPeople(
        [{ email: 'malte@matproof.com', createdAt: daysAgo(1) }],
        [{ email: 'x@example.com', createdAt: daysAgo(1), orgs: [org()] }],
      ),
    ).toEqual([]);
  });
});

describe('computeSignupFunnel', () => {
  const leads = [
    { email: 'a@a.de', createdAt: daysAgo(2) },
    { email: 'b@b.de', createdAt: daysAgo(2) },
    { email: 'c@c.de', createdAt: daysAgo(2) },
    { email: 'old@o.de', createdAt: daysAgo(10) },
  ];
  const users = [
    { email: 'a@a.de', createdAt: daysAgo(2), orgs: [org({ checkoutStartedAt: daysAgo(2), cardAdded: true, integrationConnected: true })] },
    { email: 'b@b.de', createdAt: daysAgo(2), orgs: [org({ checkoutStartedAt: daysAgo(2) })] },
    { email: 'direct@d.de', createdAt: daysAgo(1), orgs: [] },
  ];

  it('counts each step and the share of the previous step', () => {
    const f = computeSignupFunnel(leads, users, NOW);
    const last7 = f.periods.find((p) => p.key === 'last7')!;
    expect(last7.steps.map((s) => s.count)).toEqual([3, 3, 2, 2, 1, 1]);
    expect(last7.steps.map((s) => s.pctOfPrevious)).toEqual([null, 100, 66.7, 100, 50, 100]);
    expect(last7.websiteEmailsWithAccount).toBe(2);
    expect(last7.directSignups).toBe(1);
  });

  it('puts older people only into the longer periods', () => {
    const f = computeSignupFunnel(leads, users, NOW);
    expect(f.periods.find((p) => p.key === 'last30')!.steps[0].count).toBe(4);
  });

  it('returns 0 and no percentage for an empty base', () => {
    const f = computeSignupFunnel([], [], NOW);
    expect(f.periods[0].steps.every((s) => s.count === 0)).toBe(true);
    expect(f.periods[0].steps[1].pctOfPrevious).toBeNull();
  });

  it('lists the newest people first, capped', () => {
    const f = computeSignupFunnel(leads, users, NOW, 2);
    expect(f.recent.map((r) => r.email)).toEqual(['direct@d.de', 'a@a.de']);
  });

  it('loads data back to the earlier of launch and 30 days ago', () => {
    expect(funnelDataSince(new Date('2026-11-01T00:00:00Z'))).toEqual(new Date('2026-10-02T00:00:00Z'));
    expect(funnelDataSince(new Date('2027-01-15T00:00:00Z'))).toEqual(SELF_SERVE_LAUNCH);
  });
});
