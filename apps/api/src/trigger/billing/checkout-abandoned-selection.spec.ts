import {
  type AbandonedCheckoutSnapshot,
  checkoutCandidateWindow,
  checkoutMailToSend,
  isOwnerRole,
} from './checkout-abandoned-selection';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const NOW = new Date('2026-11-21T12:00:00Z');
const ago = (ms: number) => new Date(NOW.getTime() - ms);

function org(
  over: Partial<AbandonedCheckoutSnapshot> = {},
): AbandonedCheckoutSnapshot {
  return {
    isDemo: false,
    hasAccess: false,
    checkoutStartedAt: ago(3 * HOUR),
    trialEndsAt: null,
    hasStripeSubscription: false,
    alreadySent: [],
    ...over,
  };
}

describe('checkoutMailToSend: mail 1', () => {
  it('sends mail 1 two hours after checkout started', () => {
    expect(
      checkoutMailToSend(org({ checkoutStartedAt: ago(2 * HOUR) }), NOW),
    ).toBe(1);
  });

  it('waits for the first 2 hours', () => {
    expect(
      checkoutMailToSend(
        org({ checkoutStartedAt: ago(2 * HOUR - 60_000) }),
        NOW,
      ),
    ).toBeNull();
  });

  it('never sends mail 1 twice', () => {
    expect(
      checkoutMailToSend(org({ alreadySent: ['checkout-1'] }), NOW),
    ).toBeNull();
  });

  it('does not send mail 1 after 24 hours, so mail 2 is at least a day later', () => {
    expect(
      checkoutMailToSend(org({ checkoutStartedAt: ago(30 * HOUR) }), NOW),
    ).toBeNull();
  });

  it('ignores the trial reminder keys in the same array', () => {
    expect(checkoutMailToSend(org({ alreadySent: [3, 'card-3'] }), NOW)).toBe(
      1,
    );
  });
});

describe('checkoutMailToSend: mail 2', () => {
  it('sends mail 2 at 48 hours after mail 1', () => {
    expect(
      checkoutMailToSend(
        org({ checkoutStartedAt: ago(2 * DAY), alreadySent: ['checkout-1'] }),
        NOW,
      ),
    ).toBe(2);
  });

  it('sends mail 2 alone when mail 1 was missed', () => {
    expect(
      checkoutMailToSend(org({ checkoutStartedAt: ago(3 * DAY) }), NOW),
    ).toBe(2);
  });

  it('sends nothing between 24 and 48 hours', () => {
    expect(
      checkoutMailToSend(
        org({ checkoutStartedAt: ago(36 * HOUR), alreadySent: ['checkout-1'] }),
        NOW,
      ),
    ).toBeNull();
  });

  it('sends at most two mails', () => {
    expect(
      checkoutMailToSend(
        org({
          checkoutStartedAt: ago(4 * DAY),
          alreadySent: ['checkout-1', 'checkout-2'],
        }),
        NOW,
      ),
    ).toBeNull();
    expect(
      checkoutMailToSend(
        org({ checkoutStartedAt: ago(4 * DAY), alreadySent: ['checkout-2'] }),
        NOW,
      ),
    ).toBeNull();
  });

  it('stops after 7 days', () => {
    expect(
      checkoutMailToSend(org({ checkoutStartedAt: ago(7 * DAY) }), NOW),
    ).toBeNull();
  });
});

describe('checkoutMailToSend: guards', () => {
  it('never mails a demo org', () => {
    expect(checkoutMailToSend(org({ isDemo: true }), NOW)).toBeNull();
  });

  it('never mails an org that finished checkout', () => {
    expect(checkoutMailToSend(org({ hasAccess: true }), NOW)).toBeNull();
    expect(
      checkoutMailToSend(org({ hasStripeSubscription: true }), NOW),
    ).toBeNull();
  });

  it('never mails an org that did not open checkout', () => {
    expect(
      checkoutMailToSend(org({ checkoutStartedAt: null }), NOW),
    ).toBeNull();
  });

  it('skips an org whose trial is used up, because "€0 today" would be false', () => {
    expect(checkoutMailToSend(org({ trialEndsAt: ago(DAY) }), NOW)).toBeNull();
  });

  it('still mails a legacy trial org that would keep its remaining trial', () => {
    expect(
      checkoutMailToSend(
        org({ trialEndsAt: new Date(NOW.getTime() + 5 * DAY) }),
        NOW,
      ),
    ).toBe(1);
  });
});

describe('isOwnerRole', () => {
  it('reads the comma-separated role list', () => {
    expect(isOwnerRole('owner')).toBe(true);
    expect(isOwnerRole('employee, owner')).toBe(true);
    expect(isOwnerRole('admin')).toBe(false);
    expect(isOwnerRole('co-owner')).toBe(false);
    expect(isOwnerRole(null)).toBe(false);
  });
});

describe('checkoutCandidateWindow', () => {
  it('covers 2 hours to 7 days back', () => {
    const w = checkoutCandidateWindow(NOW);
    expect(w.startedBefore).toEqual(ago(2 * HOUR));
    expect(w.startedAfter).toEqual(ago(7 * DAY));
  });
});
