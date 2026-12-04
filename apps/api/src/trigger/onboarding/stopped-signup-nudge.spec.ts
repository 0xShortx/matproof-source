import {
  continueUrlFor,
  decideNudge,
  isNudgeCandidate,
  NUDGE_START,
  TRIAL_LEAD_BASIS,
} from './stopped-signup-nudge';

jest.mock('@matproof/db', () => ({ db: {} }));
jest.mock('@matproof/email/lib/stopped-signup-nudge', () => ({ sendStoppedSignupNudgeEmail: jest.fn() }));
jest.mock('@matproof/email/emails/stopped-signup-nudge', () => ({ stoppedSignupLocale: (r: unknown) => (r === 'de' ? 'de' : 'en') }));
jest.mock('@trigger.dev/sdk', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
  schedules: { task: (config: unknown) => config },
}));

const NOW = new Date('2026-11-02T12:00:00Z').getTime();
const hoursAgo = (h: number) => new Date(NOW - h * 60 * 60 * 1000);
const lead = (over: Partial<{ createdAt: Date; status: string; metadata: unknown }> = {}) => ({
  createdAt: hoursAgo(30),
  status: 'new',
  metadata: { basis: TRIAL_LEAD_BASIS },
  ...over,
});

/**
 * Trial emails from the landing page were stored in db.lead and then never
 * read: anyone who stopped before the card heard nothing. One note, once.
 */
describe('isNudgeCandidate', () => {
  it('nudges a trial lead between 24 and 72 hours old', () => {
    expect(isNudgeCandidate(lead({ createdAt: hoursAgo(24) }), NOW)).toBe(true);
    expect(isNudgeCandidate(lead({ createdAt: hoursAgo(71) }), NOW)).toBe(true);
  });

  it('waits until 24 hours have passed', () => {
    expect(isNudgeCandidate(lead({ createdAt: hoursAgo(23) }), NOW)).toBe(false);
  });

  it('gives up after 72 hours', () => {
    expect(isNudgeCandidate(lead({ createdAt: hoursAgo(73) }), NOW)).toBe(false);
  });

  it('never mails leads captured before the launch date', () => {
    const before = new Date(NUDGE_START.getTime() - 60_000);
    expect(isNudgeCandidate(lead({ createdAt: before }), before.getTime() + 30 * 3600_000)).toBe(false);
  });

  it('never mails the same lead twice', () => {
    expect(
      isNudgeCandidate(lead({ metadata: { basis: TRIAL_LEAD_BASIS, nudgeSentAt: '2026-11-01T00:00:00Z' } }), NOW),
    ).toBe(false);
  });

  it('respects unsubscribed and hand-handled leads', () => {
    expect(isNudgeCandidate(lead({ status: 'unsubscribed' }), NOW)).toBe(false);
    expect(isNudgeCandidate(lead({ status: 'contacted' }), NOW)).toBe(false);
  });

  it('ignores leads that did not come from a trial email field', () => {
    expect(isNudgeCandidate(lead({ metadata: { basis: 'newsletter' } }), NOW)).toBe(false);
    expect(isNudgeCandidate(lead({ metadata: null }), NOW)).toBe(false);
  });
});

describe('decideNudge', () => {
  const org = (over = {}) => ({ orgId: 'org_1', isDemo: false, hasAccess: false, stripeSubscriptionId: null, ...over });

  it('sends the sign-in variant when there is no user', () => {
    expect(decideNudge(null)).toEqual({ send: true, variant: 'no-account' });
  });

  it('skips a user whose org has access', () => {
    expect(decideNudge([org({ hasAccess: true })])).toEqual({ send: false, reason: 'converted' });
  });

  it('leaves a user whose org opened checkout to the checkout-abandoned task', () => {
    expect(decideNudge([org({ checkoutStartedAt: new Date('2026-11-20T10:00:00Z') })])).toEqual({
      send: false,
      reason: 'checkout-followup',
    });
  });

  it('skips a user whose org has a Stripe subscription', () => {
    expect(decideNudge([org({ stripeSubscriptionId: 'sub_1' })])).toEqual({ send: false, reason: 'converted' });
  });

  it('sends the plan variant when the user stopped at the card', () => {
    expect(decideNudge([org()])).toEqual({ send: true, variant: 'no-card', orgId: 'org_1' });
  });

  it('does not count a demo sandbox as converted', () => {
    expect(decideNudge([org({ isDemo: true, hasAccess: true })])).toEqual({
      send: true,
      variant: 'no-card',
      orgId: null,
    });
  });
});

describe('continueUrlFor', () => {
  it('links back to the trial start with the email prefilled', () => {
    expect(continueUrlFor({ send: true, variant: 'no-account' }, 'a+b@x.de')).toBe(
      'https://app.matproof.com/auth?product=compliance&email=a%2Bb%40x.de&utm_source=nudge&utm_medium=email',
    );
  });

  it('links to the plan page of the stopped org', () => {
    expect(continueUrlFor({ send: true, variant: 'no-card', orgId: 'org_9' }, 'a@x.de')).toBe(
      'https://app.matproof.com/en/upgrade/org_9',
    );
  });
});

describe('German leads', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const mod = require('./stopped-signup-nudge');
  it('links German leads to the German trial, plan and demo pages', () => {
    expect(mod.continueUrlFor({ send: true, variant: 'no-account' }, 'a@b.de', 'de')).toContain('/de/auth?product=compliance');
    expect(mod.continueUrlFor({ send: true, variant: 'no-card', orgId: 'org_1' }, 'a@b.de', 'de')).toMatch(/\/de\/upgrade\/org_1$/);
    expect(mod.demoUrlFor('de')).toBe('https://matproof.com/de/demo');
    expect(mod.demoUrlFor('en')).toBe('https://matproof.com/demo');
  });
});
