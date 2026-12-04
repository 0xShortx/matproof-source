import { billableOrganizationFilter } from './billable-organization-filter';

/**
 * The filter is a Prisma where-input, so these tests assert its shape rather
 * than run it. The point is to lock the four accepted cases in place — a
 * regression here silently either bills nobody or keeps running work for dead
 * trial orgs.
 */
describe('billableOrganizationFilter', () => {
  const now = new Date('2026-08-14T12:00:00.000Z');

  it('always requires hasAccess', () => {
    expect(billableOrganizationFilter(now).hasAccess).toBe(true);
  });

  it('never includes demo sandboxes', () => {
    expect(billableOrganizationFilter(now).isDemo).toBe(false);
  });

  it('accepts orgs with no trial, a running trial, a card, or a pentest sub', () => {
    expect(billableOrganizationFilter(now).OR).toEqual([
      { trialEndsAt: null },
      { trialEndsAt: { gt: now } },
      { billing: { cardCollected: true } },
      { pentestSubscription: { status: 'active' } },
    ]);
  });

  it('compares the trial against the passed timestamp', () => {
    const other = new Date('2020-01-01T00:00:00.000Z');
    const or = billableOrganizationFilter(other).OR as Array<{ trialEndsAt?: { gt: Date } }>;
    expect(or[1].trialEndsAt?.gt).toBe(other);
  });
});
