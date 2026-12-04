import { daysUntil, hasOwnerOrAdmin, milestoneToSend, REMINDER_DAYS } from './trial-reminder-schedule';

jest.mock('@matproof/db', () => ({ db: {} }));
jest.mock('@matproof/email', () => ({ sendTrialReminderEmail: jest.fn() }));
jest.mock('@trigger.dev/sdk', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
  schedules: { task: (config: unknown) => config },
}));

const NOW = new Date('2026-08-11T09:00:00Z').getTime();
const inDays = (d: number) => new Date(NOW + d * 24 * 60 * 60 * 1000 + 60_000);

/**
 * sendTrialReminderEmail existed, fully written, with nothing calling it, and
 * nothing read trialEndsAt on a schedule. Trials expired in silence — the
 * customer hit the upgrade wall with no warning and heard nothing afterwards.
 */
describe('milestoneToSend', () => {
  it.each(REMINDER_DAYS)('emails at %i day(s) left', (d) => {
    expect(milestoneToSend({ trialEndsAt: inDays(d), alreadySent: [], now: NOW })).toBe(d);
  });

  it('says nothing on a day that is not a milestone', () => {
    expect(milestoneToSend({ trialEndsAt: inDays(5), alreadySent: [], now: NOW })).toBeNull();
    expect(milestoneToSend({ trialEndsAt: inDays(2), alreadySent: [], now: NOW })).toBeNull();
  });

  it('never emails the same milestone twice', () => {
    expect(milestoneToSend({ trialEndsAt: inDays(3), alreadySent: [3], now: NOW })).toBeNull();
  });

  it('still emails a later milestone after an earlier one was sent', () => {
    expect(milestoneToSend({ trialEndsAt: inDays(1), alreadySent: [7, 3], now: NOW })).toBe(1);
  });

  it('stops once the trial has already ended', () => {
    expect(milestoneToSend({ trialEndsAt: inDays(-1), alreadySent: [], now: NOW })).toBeNull();
    expect(milestoneToSend({ trialEndsAt: inDays(-30), alreadySent: [], now: NOW })).toBeNull();
  });

  it('ignores an organisation with no trial', () => {
    expect(milestoneToSend({ trialEndsAt: null, alreadySent: [], now: NOW })).toBeNull();
  });

  it('counts a trial ending later today as 0 days left, not 1', () => {
    const endsIn3Hours = new Date(NOW + 3 * 60 * 60 * 1000);
    expect(daysUntil(endsIn3Hours, NOW)).toBe(0);
    expect(milestoneToSend({ trialEndsAt: endsIn3Hours, alreadySent: [], now: NOW })).toBe(0);
  });
});

/**
 * Member.role is a comma-separated list in production: "owner",
 * "owner,employee", "employee,contractor,admin". Matching it with equality
 * finds 22 of the 42 members who are actually owners or admins, so the reminder
 * would have silently skipped most organisations.
 */
describe('hasOwnerOrAdmin', () => {
  it.each(['owner', 'admin', 'owner,employee', 'owner,admin', 'employee,contractor,admin', 'owner,employee,auditor'])(
    'accepts %s',
    (role) => expect(hasOwnerOrAdmin(role)).toBe(true),
  );

  it.each(['employee', 'auditor', 'contractor', 'employee,contractor', 'contractor,employee'])(
    'rejects %s',
    (role) => expect(hasOwnerOrAdmin(role)).toBe(false),
  );

  it('tolerates spacing and casing', () => {
    expect(hasOwnerOrAdmin(' Owner , employee ')).toBe(true);
    expect(hasOwnerOrAdmin('ADMIN')).toBe(true);
  });

  it('does not match a role that merely contains the word', () => {
    expect(hasOwnerOrAdmin('coowner')).toBe(false);
    expect(hasOwnerOrAdmin('subadmin')).toBe(false);
  });

  it('handles a missing role', () => {
    expect(hasOwnerOrAdmin(null)).toBe(false);
    expect(hasOwnerOrAdmin(undefined)).toBe(false);
    expect(hasOwnerOrAdmin('')).toBe(false);
  });
});

describe('card-trial reminders', () => {
  // Imported lazily so the mocks above are in place.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const mod = require('./trial-reminder-schedule');

  it('emails at 3 days and 1 day before the first charge only', () => {
    expect(mod.cardMilestoneToSend({ trialEndsAt: inDays(3), alreadySent: [], now: NOW })).toBe(3);
    expect(mod.cardMilestoneToSend({ trialEndsAt: inDays(1), alreadySent: [], now: NOW })).toBe(1);
    expect(mod.cardMilestoneToSend({ trialEndsAt: inDays(7), alreadySent: [], now: NOW })).toBeNull();
    expect(mod.cardMilestoneToSend({ trialEndsAt: inDays(0), alreadySent: [], now: NOW })).toBeNull();
  });

  it('dedupes on its own keys, independent of legacy milestones', () => {
    expect(mod.cardMilestoneToSend({ trialEndsAt: inDays(3), alreadySent: ['card-3'], now: NOW })).toBeNull();
    // A legacy "3 days" reminder (number 3) must not block the card one.
    expect(mod.cardMilestoneToSend({ trialEndsAt: inDays(3), alreadySent: [7, 3], now: NOW })).toBe(3);
  });

  it('parses the stored JSON defensively', () => {
    expect(mod.parseRemindersSent(null)).toEqual([]);
    expect(mod.parseRemindersSent('x')).toEqual([]);
    expect(mod.parseRemindersSent([7, 'card-3', null, {}])).toEqual([7, 'card-3']);
  });
});
