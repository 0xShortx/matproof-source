import {
  type BehaviourEmailKey,
  type CheckRunLite,
  isPaying,
  type OrgEmailSnapshot,
  providerForOrg,
  selectEmail,
  summarizeCheckRuns,
} from './onboarding-email-selection';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
// 09:05 UTC = the morning run, when day-based emails may go out.
const MORNING = new Date('2027-03-01T09:05:00Z');
const AFTERNOON = new Date('2027-03-01T15:05:00Z');

const emptyChecks = { passing: 0, failing: 0, fixed: 0, firstFailing: null };

function org(overrides: Partial<OrgEmailSnapshot> = {}, now = MORNING): OrgEmailSnapshot {
  return {
    createdAt: new Date(now.getTime() - 2 * HOUR),
    onboardingCompleted: true,
    isDemo: false,
    hasAccess: true,
    trialEndsAt: new Date(now.getTime() + 10 * DAY),
    cardCollected: false,
    hasStripeSubscription: false,
    activeConnectionCount: 0,
    identityProvider: 'google-workspace',
    checks: emptyChecks,
    ...overrides,
  };
}

const none = new Set<BehaviourEmailKey>();
const ago = (ms: number, now = MORNING) => new Date(now.getTime() - ms);

describe('selectEmail: 1h slot (trust portal, connect as fallback)', () => {
  const at1h = (o: Partial<OrgEmailSnapshot> = {}) =>
    org({ createdAt: ago(HOUR + 60_000, AFTERNOON), ...o }, AFTERNOON);

  it('sends trust_1h one hour after onboarding when nothing is connected', () => {
    expect(selectEmail({ org: at1h(), alreadySent: none, now: AFTERNOON })).toBe('trust_1h');
  });

  it('also sends trust_1h when the provider is "other"', () => {
    expect(selectEmail({ org: at1h({ identityProvider: 'other' }), alreadySent: none, now: AFTERNOON })).toBe(
      'trust_1h',
    );
  });

  it('falls back to connect_1h when the trust portal is already published', () => {
    expect(selectEmail({ org: at1h({ trustPortalPublished: true }), alreadySent: none, now: AFTERNOON })).toBe(
      'connect_1h',
    );
  });

  it('sends nothing in the 1h slot when the portal is on and the provider is "other"', () => {
    expect(
      selectEmail({
        org: at1h({ trustPortalPublished: true, identityProvider: 'other' }),
        alreadySent: none,
        now: AFTERNOON,
      }),
    ).toBeNull();
  });

  it('sends only one email per slot: no connect_1h after trust_1h', () => {
    expect(
      selectEmail({ org: at1h({ trustPortalPublished: true }), alreadySent: new Set(['trust_1h']), now: AFTERNOON }),
    ).toBeNull();
  });

  it('sends only one email per slot: no trust_1h after a connect_1h from before the change', () => {
    expect(selectEmail({ org: at1h(), alreadySent: new Set(['connect_1h']), now: AFTERNOON })).toBeNull();
  });

  it('waits for the first hour to pass', () => {
    expect(selectEmail({ org: org({ createdAt: ago(30 * 60_000) }), alreadySent: none, now: MORNING })).toBeNull();
  });

  it('stops once something is connected', () => {
    expect(selectEmail({ org: at1h({ activeConnectionCount: 1 }), alreadySent: none, now: AFTERNOON })).toBeNull();
  });

  it('needs onboarding to be finished', () => {
    expect(selectEmail({ org: at1h({ onboardingCompleted: false }), alreadySent: none, now: AFTERNOON })).toBeNull();
  });
});

describe('selectEmail: 24h slot (questionnaire, connect as fallback)', () => {
  const at24h = (o: Partial<OrgEmailSnapshot> = {}) =>
    org({ createdAt: ago(DAY + HOUR, AFTERNOON), ...o }, AFTERNOON);
  const after1h = new Set<BehaviourEmailKey>(['trust_1h']);

  it('sends questionnaire_24h after a day, at any hour', () => {
    expect(selectEmail({ org: at24h(), alreadySent: after1h, now: AFTERNOON })).toBe('questionnaire_24h');
  });

  it('also sends it when the 1h mail was never sent', () => {
    expect(selectEmail({ org: at24h(), alreadySent: none, now: AFTERNOON })).toBe('questionnaire_24h');
  });

  it('falls back to connect_24h when a questionnaire is already answered', () => {
    expect(
      selectEmail({ org: at24h({ questionnaireAnswered: true }), alreadySent: after1h, now: AFTERNOON }),
    ).toBe('connect_24h');
  });

  it('sends nothing in the 24h slot when answered and the provider is "other"', () => {
    expect(
      selectEmail({
        org: at24h({ questionnaireAnswered: true, identityProvider: 'other' }),
        alreadySent: after1h,
        now: AFTERNOON,
      }),
    ).toBeNull();
  });

  it('never repeats the slot: no questionnaire_24h after connect_24h, and the other way round', () => {
    expect(selectEmail({ org: at24h(), alreadySent: new Set(['connect_24h']), now: AFTERNOON })).toBeNull();
    expect(
      selectEmail({
        org: at24h({ questionnaireAnswered: true }),
        alreadySent: new Set(['questionnaire_24h']),
        now: AFTERNOON,
      }),
    ).toBeNull();
  });

  it('stops after 72 hours', () => {
    const o = org({ createdAt: ago(3 * DAY + HOUR, AFTERNOON) }, AFTERNOON);
    expect(selectEmail({ org: o, alreadySent: none, now: AFTERNOON })).toBeNull();
  });

  it('stops once something is connected', () => {
    expect(selectEmail({ org: at24h({ activeConnectionCount: 1 }), alreadySent: none, now: AFTERNOON })).toBeNull();
  });
});

describe('selectEmail: guards', () => {
  it('never mails a demo org', () => {
    for (const createdAt of [ago(2 * HOUR), ago(3 * DAY + HOUR), ago(10 * DAY + HOUR)]) {
      expect(selectEmail({ org: org({ isDemo: true, createdAt }), alreadySent: none, now: MORNING })).toBeNull();
    }
    expect(
      selectEmail({ org: org({ isDemo: true, trialEndsAt: ago(30 * DAY + HOUR) }), alreadySent: none, now: MORNING }),
    ).toBeNull();
  });

  it('never mails an org without a trial date (hand-provisioned)', () => {
    expect(selectEmail({ org: org({ trialEndsAt: null }), alreadySent: none, now: MORNING })).toBeNull();
  });

  it('never mails a paying org', () => {
    const paying = org({
      createdAt: ago(10 * DAY + HOUR),
      trialEndsAt: ago(DAY),
      cardCollected: true,
      hasStripeSubscription: true,
    });
    expect(isPaying(paying, MORNING)).toBe(true);
    expect(selectEmail({ org: paying, alreadySent: none, now: MORNING })).toBeNull();
  });

  it('treats a card-upfront trial that is still running as not paying', () => {
    expect(isPaying(org({ cardCollected: true, hasStripeSubscription: true }), MORNING)).toBe(false);
  });
});

describe('selectEmail: day 3 first fix', () => {
  const failing = {
    passing: 2,
    failing: 4,
    fixed: 0,
    firstFailing: { checkName: '2FA for all users', connectionId: 'icn_1', taskId: null },
  };

  it('sends on day 3 in the morning run when checks fail and nothing is fixed', () => {
    const o = org({ createdAt: ago(3 * DAY + HOUR), activeConnectionCount: 1, checks: failing });
    expect(selectEmail({ org: o, alreadySent: none, now: MORNING })).toBe('first_fix_d3');
  });

  it('does not send outside the morning run', () => {
    const o = org({ createdAt: ago(3 * DAY + HOUR, AFTERNOON), activeConnectionCount: 1, checks: failing }, AFTERNOON);
    expect(selectEmail({ org: o, alreadySent: none, now: AFTERNOON })).toBeNull();
  });

  it('never sends first_fix_d3 without a connection', () => {
    const o = org({ createdAt: ago(3 * DAY + HOUR), activeConnectionCount: 0, checks: failing });
    expect(selectEmail({ org: o, alreadySent: none, now: MORNING })).toBeNull();
  });

  it('does not send once one check is fixed', () => {
    const o = org({ createdAt: ago(3 * DAY + HOUR), activeConnectionCount: 1, checks: { ...failing, fixed: 1 } });
    expect(selectEmail({ org: o, alreadySent: none, now: MORNING })).toBeNull();
  });
});

describe('selectEmail: day 10 summary', () => {
  it('sends on day 10, also with nothing connected', () => {
    const o = org({ createdAt: ago(10 * DAY + HOUR) });
    expect(selectEmail({ org: o, alreadySent: none, now: MORNING })).toBe('summary_d10');
  });

  it('does not send after the trial has ended', () => {
    const o = org({ createdAt: ago(10 * DAY + HOUR), trialEndsAt: ago(HOUR) });
    expect(selectEmail({ org: o, alreadySent: none, now: MORNING })).toBeNull();
  });
});

describe('selectEmail: win-back', () => {
  const ended = (days: number) =>
    org({ createdAt: ago((days + 14) * DAY), trialEndsAt: ago(days * DAY + HOUR), hasAccess: false });

  it('sends winback_d30 30 days after an unpaid trial ended', () => {
    expect(selectEmail({ org: ended(30), alreadySent: none, now: MORNING })).toBe('winback_d30');
  });

  it('sends winback_d60 60 days after', () => {
    expect(selectEmail({ org: ended(60), alreadySent: new Set(['winback_d30']), now: MORNING })).toBe('winback_d60');
  });

  it('sends nothing between the two', () => {
    expect(selectEmail({ org: ended(45), alreadySent: none, now: MORNING })).toBeNull();
  });

  it('also mails a trial that ended without onboarding being finished', () => {
    expect(selectEmail({ org: { ...ended(30), onboardingCompleted: false }, alreadySent: none, now: MORNING })).toBe('winback_d30');
  });
});

describe('summarizeCheckRuns', () => {
  const run = (o: Partial<CheckRunLite>): CheckRunLite => ({
    connectionId: 'icn_1',
    checkId: 'mfa',
    checkName: 'MFA',
    status: 'success',
    failedCount: 0,
    passedCount: 3,
    createdAt: new Date('2026-10-20T06:00:00Z'),
    ...o,
  });

  it('counts a check that failed and then passed as fixed', () => {
    const s = summarizeCheckRuns([
      run({ status: 'failed', failedCount: 2, createdAt: new Date('2026-10-20T06:00:00Z') }),
      run({ createdAt: new Date('2026-10-21T06:00:00Z') }),
    ]);
    expect(s).toMatchObject({ passing: 1, failing: 0, fixed: 1 });
  });

  it('uses the latest run per check and picks the smallest failure first', () => {
    const s = summarizeCheckRuns([
      run({ checkId: 'a', checkName: 'A', status: 'failed', failedCount: 9 }),
      run({ checkId: 'b', checkName: 'B', status: 'failed', failedCount: 1, taskId: 'tsk_b' }),
      run({ checkId: 'c', checkName: 'C' }),
    ]);
    expect(s.failing).toBe(2);
    expect(s.passing).toBe(1);
    expect(s.firstFailing).toEqual({ checkName: 'B', connectionId: 'icn_1', taskId: 'tsk_b' });
  });

  it('ignores inconclusive and running runs', () => {
    const s = summarizeCheckRuns([
      run({ status: 'inconclusive', failedCount: 5 }),
      run({ checkId: 'x', status: 'running' }),
    ]);
    expect(s).toEqual({ passing: 0, failing: 0, fixed: 0, firstFailing: null });
  });
});

describe('providerForOrg', () => {
  it('maps the onboarding answer to a provider name', () => {
    expect(providerForOrg('microsoft-365').name).toBe('Microsoft 365');
    expect(providerForOrg('google-workspace').name).toBe('Google Workspace');
    expect(providerForOrg(null).name).toBe('Google Workspace');
  });
});

describe('selectEmail: launch cutoff', () => {
  it('never mails an org created before the self-serve launch', () => {
    const now = new Date('2026-11-04T09:05:00Z');
    const oldTrial = org(
      { createdAt: new Date('2026-09-21T10:00:00Z'), trialEndsAt: new Date('2026-10-05T10:00:00Z') },
      now,
    );
    expect(selectEmail({ org: oldTrial, alreadySent: none, now })).toBeNull();
  });
});

// Real prod snapshot of the test org org_6b0171756c1656196de75348 (21.11.2026):
// card trial (trialing), trust portal published, sample questionnaire answered.
// The rules pick a mail at the right runs; no mail went out only because the
// Trigger.dev prod env lacked Redis and a Resend sender (see env-preflight).
describe('selectEmail: prod test org 21.11.2026', () => {
  const snapshot: OrgEmailSnapshot = {
    createdAt: new Date('2026-11-21T10:24:52.879Z'),
    onboardingCompleted: true,
    isDemo: false,
    hasAccess: true,
    trialEndsAt: new Date('2026-12-05T10:32:05Z'),
    cardCollected: true,
    hasStripeSubscription: true,
    activeConnectionCount: 0,
    identityProvider: 'google-workspace',
    checks: emptyChecks,
    trustPortalPublished: true,
    questionnaireAnswered: true,
  };
  const at = (iso: string, sent: BehaviourEmailKey[] = []) =>
    selectEmail({ org: snapshot, alreadySent: new Set(sent), now: new Date(iso) });

  it('sends nothing in the 11:05 run (40 minutes old)', () => {
    expect(at('2026-11-21T11:05:00Z')).toBeNull();
  });

  it('sends connect_1h in the 12:05 run (trust portal already live)', () => {
    expect(at('2026-11-21T12:05:00Z')).toBe('connect_1h');
  });

  it('sends connect_24h in the 22.11. 11:05 run (questionnaire already answered)', () => {
    expect(at('2026-11-22T11:05:00Z', ['connect_1h'])).toBe('connect_24h');
  });

  it('a trialing card subscription is not treated as paying', () => {
    expect(isPaying(snapshot, new Date('2026-11-21T12:05:00Z'))).toBe(false);
  });
});
