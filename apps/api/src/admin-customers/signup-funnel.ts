/**
 * Self-serve signup funnel, computed from the database only.
 *
 * The app tracked one funnel event (`checkout_completed`), so nobody could see
 * where a self-serve signup stopped. Every step below is already a row or a
 * column we write anyway; this just lines them up per person.
 *
 * A "person" is an email address: a website trial email (db.lead), a user, or
 * both. People are bucketed into a period by the first time we saw them.
 */

export const SELF_SERVE_LAUNCH = new Date('2026-10-28T00:00:00Z');

/** Lead.metadata.basis written by the landing email field (trial mode). */
export const TRIAL_LEAD_BASIS = 'legitimate_interest_trial_signup';

// demo.matproof.invalid = seeded demo-sandbox users (one set per /demo visit).
const INTERNAL_DOMAINS = ['matproof.com', 'example.com', 'demo.matproof.invalid'];

export const FUNNEL_STEPS = [
  { key: 'websiteEmail', label: 'Email entered on website' },
  { key: 'account', label: 'Account created' },
  { key: 'setup', label: 'Setup done (organization created)' },
  { key: 'checkout', label: 'Checkout opened' },
  { key: 'card', label: 'Card added (trial active)' },
  { key: 'integration', label: 'First integration connected' },
] as const;

export type FunnelStepKey = (typeof FUNNEL_STEPS)[number]['key'];

export interface FunnelLeadInput {
  email: string;
  createdAt: Date;
}

export interface FunnelOrgInput {
  id: string;
  name: string;
  isDemo: boolean;
  checkoutStartedAt: Date | null;
  cardAdded: boolean;
  integrationConnected: boolean;
}

export interface FunnelUserInput {
  email: string;
  createdAt: Date;
  orgs: FunnelOrgInput[];
}

export interface FunnelPerson {
  email: string;
  firstSeenAt: Date;
  fromWebsite: boolean;
  orgName: string | null;
  steps: Record<FunnelStepKey, boolean>;
  /** Furthest step reached, by the order in FUNNEL_STEPS. */
  reached: FunnelStepKey;
}

export interface FunnelStepCount {
  key: FunnelStepKey;
  label: string;
  count: number;
  /** Share of the previous step, 0–100, null for the first step or a 0 base. */
  pctOfPrevious: number | null;
}

export interface FunnelPeriod {
  key: 'last7' | 'last30' | 'sinceLaunch';
  label: string;
  since: string;
  steps: FunnelStepCount[];
  /** Website emails that went on to create an account. */
  websiteEmailsWithAccount: number;
  /** Accounts that never entered the website email field (direct /auth). */
  directSignups: number;
}

export interface SignupFunnel {
  generatedAt: string;
  periods: FunnelPeriod[];
  recent: Array<Omit<FunnelPerson, 'firstSeenAt'> & { firstSeenAt: string }>;
}

export function isInternalEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split('@')[1] ?? '';
  return INTERNAL_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`));
}

/**
 * Merge leads and users into one row per email, with the steps each reached.
 * Internal emails are dropped; demo sandbox orgs never count for a step.
 */
export function buildFunnelPeople(
  leads: FunnelLeadInput[],
  users: FunnelUserInput[],
): FunnelPerson[] {
  const people = new Map<string, FunnelPerson>();

  const get = (rawEmail: string, seenAt: Date): FunnelPerson | null => {
    const email = rawEmail.trim().toLowerCase();
    if (!email || isInternalEmail(email)) return null;
    let person = people.get(email);
    if (!person) {
      person = {
        email,
        firstSeenAt: seenAt,
        fromWebsite: false,
        orgName: null,
        steps: {
          websiteEmail: false,
          account: false,
          setup: false,
          checkout: false,
          card: false,
          integration: false,
        },
        reached: 'websiteEmail',
      };
      people.set(email, person);
    } else if (seenAt < person.firstSeenAt) {
      person.firstSeenAt = seenAt;
    }
    return person;
  };

  for (const lead of leads) {
    const person = get(lead.email, lead.createdAt);
    if (!person) continue;
    person.fromWebsite = true;
    person.steps.websiteEmail = true;
  }

  for (const user of users) {
    const person = get(user.email, user.createdAt);
    if (!person) continue;
    person.steps.account = true;
    const realOrgs = user.orgs.filter((o) => !o.isDemo);
    if (realOrgs.length > 0) {
      person.steps.setup = true;
      person.orgName = realOrgs[0].name;
    }
    if (realOrgs.some((o) => o.checkoutStartedAt)) person.steps.checkout = true;
    if (realOrgs.some((o) => o.cardAdded)) {
      person.steps.card = true;
      // A card can only be added through checkout, also before checkoutStartedAt existed.
      person.steps.checkout = true;
    }
    if (realOrgs.some((o) => o.integrationConnected)) person.steps.integration = true;
  }

  for (const person of people.values()) {
    const order = FUNNEL_STEPS.map((s) => s.key);
    const furthest = [...order].reverse().find((k) => person.steps[k]);
    person.reached = furthest ?? 'websiteEmail';
  }

  return [...people.values()];
}

function pct(count: number, base: number): number | null {
  if (base <= 0) return null;
  return Math.round((count / base) * 1000) / 10;
}

export function countFunnelPeriod(
  people: FunnelPerson[],
  period: { key: FunnelPeriod['key']; label: string; since: Date },
): FunnelPeriod {
  const cohort = people.filter((p) => p.firstSeenAt >= period.since);
  const counts = FUNNEL_STEPS.map((s) => cohort.filter((p) => p.steps[s.key]).length);
  return {
    key: period.key,
    label: period.label,
    since: period.since.toISOString(),
    steps: FUNNEL_STEPS.map((s, i) => ({
      key: s.key,
      label: s.label,
      count: counts[i],
      pctOfPrevious: i === 0 ? null : pct(counts[i], counts[i - 1]),
    })),
    websiteEmailsWithAccount: cohort.filter((p) => p.fromWebsite && p.steps.account).length,
    directSignups: cohort.filter((p) => !p.fromWebsite && p.steps.account).length,
  };
}

/** Earliest date the funnel needs data from. */
export function funnelDataSince(now: Date): Date {
  const last30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  return last30 < SELF_SERVE_LAUNCH ? last30 : SELF_SERVE_LAUNCH;
}

export function computeSignupFunnel(
  leads: FunnelLeadInput[],
  users: FunnelUserInput[],
  now: Date = new Date(),
  recentLimit = 20,
): SignupFunnel {
  const people = buildFunnelPeople(leads, users);
  const day = 24 * 60 * 60 * 1000;
  const periods = [
    { key: 'last7' as const, label: 'Last 7 days', since: new Date(now.getTime() - 7 * day) },
    { key: 'last30' as const, label: 'Last 30 days', since: new Date(now.getTime() - 30 * day) },
    { key: 'sinceLaunch' as const, label: 'Since self-serve launch', since: SELF_SERVE_LAUNCH },
  ].map((p) => countFunnelPeriod(people, p));

  const recent = people
    .sort((a, b) => b.firstSeenAt.getTime() - a.firstSeenAt.getTime())
    .slice(0, recentLimit)
    .map((p) => ({ ...p, firstSeenAt: p.firstSeenAt.toISOString() }));

  return { generatedAt: now.toISOString(), periods, recent };
}
