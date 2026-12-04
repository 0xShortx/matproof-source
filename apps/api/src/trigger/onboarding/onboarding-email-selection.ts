/**
 * Pure selection logic for the behaviour-triggered onboarding emails.
 * No database or network access here, so it can be unit-tested directly.
 *
 * Emails (each sent at most once per org, Redis dedupe in the schedule):
 *   trust_1h          nothing connected, trust portal not published, 1h to 24h
 *   connect_1h        nothing connected, trust portal already published, 1h to 24h
 *   questionnaire_24h nothing connected, no questionnaire answered, 24h to 72h
 *   connect_24h       nothing connected, a questionnaire already answered, 24h to 72h
 *   first_fix_d3  connected, checks fail, none fixed yet, day 3 to 4
 *   summary_d10   usage summary, day 10 to 11
 *   winback_d30   trial ended 30 to 32 days ago without paying
 *   winback_d60   trial ended 60 to 62 days ago without paying
 *
 * The 1h and 24h slots each send one email at most. Most trials never connect
 * an integration (prod 21.11.2026: 1 of 26), so the slot first offers value
 * that needs no integration (trust portal, questionnaire). Only an org that
 * already did that step gets the "connect <provider>" note in its place.
 *
 * The org has no "onboarding completed at" timestamp. `createdAt` is the
 * proxy: with the short self-serve onboarding the two are minutes apart, and
 * every rule also requires `onboardingCompleted`.
 */

export type BehaviourEmailKey =
  | 'trust_1h'
  | 'connect_1h'
  | 'questionnaire_24h'
  | 'connect_24h'
  | 'first_fix_d3'
  | 'summary_d10'
  | 'winback_d30'
  | 'winback_d60';

/** Order of priority when several emails are due in the same run. */
export const BEHAVIOUR_EMAIL_KEYS: BehaviourEmailKey[] = [
  'winback_d60',
  'winback_d30',
  'summary_d10',
  'first_fix_d3',
  'questionnaire_24h',
  'connect_24h',
  'trust_1h',
  'connect_1h',
];

/**
 * Emails that share a time slot. Once one of them went out, the other is
 * never sent: an org that publishes its trust portal at hour 5 after the
 * trust_1h mail must not get connect_1h at hour 6 as well.
 */
export const SLOT_SIBLINGS: Partial<Record<BehaviourEmailKey, BehaviourEmailKey>> = {
  trust_1h: 'connect_1h',
  connect_1h: 'trust_1h',
  questionnaire_24h: 'connect_24h',
  connect_24h: 'questionnaire_24h',
};

/** Emails that only go out in the morning run, not at any hour. */
export const DAILY_KEYS: ReadonlySet<BehaviourEmailKey> = new Set([
  'first_fix_d3',
  'summary_d10',
  'winback_d30',
  'winback_d60',
]);

/** UTC hour of the morning run for day-based emails. */
export const DAILY_SEND_HOUR_UTC = 9;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export interface CheckRunLite {
  connectionId: string;
  checkId: string;
  checkName: string;
  status: string;
  failedCount: number;
  passedCount: number;
  createdAt: Date;
  taskId?: string | null;
}

export interface CheckSummary {
  /** (connection, check) pairs whose latest completed run passed. */
  passing: number;
  /** (connection, check) pairs whose latest completed run failed. */
  failing: number;
  /** Pairs that failed at some point and pass in the latest run. */
  fixed: number;
  /** The failing check to show first: the one with the fewest failures. */
  firstFailing: { checkName: string; connectionId: string; taskId: string | null } | null;
}

/**
 * Collapse check runs to one state per (connection, check).
 * Only `success` and `failed` runs carry a result. `inconclusive` runs are
 * our own execution errors and are hidden from the customer, so they are
 * ignored here too.
 *
 * Mirrors `summarizeCheckRuns` in apps/app/src/lib/getting-started/checklist.ts.
 */
export function summarizeCheckRuns(runs: CheckRunLite[]): CheckSummary {
  const byKey = new Map<string, CheckRunLite[]>();
  for (const run of runs) {
    if (run.status !== 'success' && run.status !== 'failed') continue;
    const key = `${run.connectionId}:${run.checkId}`;
    const list = byKey.get(key) ?? [];
    list.push(run);
    byKey.set(key, list);
  }

  let passing = 0;
  let failing = 0;
  let fixed = 0;
  let firstFailing: CheckSummary['firstFailing'] = null;
  let firstFailingCount = Number.POSITIVE_INFINITY;

  for (const list of byKey.values()) {
    list.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    const latest = list[list.length - 1]!;
    const latestFails = latest.failedCount > 0 || latest.status === 'failed';
    if (latestFails) {
      failing += 1;
      // Start with the smallest problem: fewest failing resources.
      if (latest.failedCount < firstFailingCount) {
        firstFailingCount = latest.failedCount;
        firstFailing = {
          checkName: latest.checkName,
          connectionId: latest.connectionId,
          taskId: latest.taskId ?? null,
        };
      }
    } else {
      passing += 1;
      const failedBefore = list
        .slice(0, -1)
        .some((r) => r.failedCount > 0 || r.status === 'failed');
      if (failedBefore) fixed += 1;
    }
  }

  return { passing, failing, fixed, firstFailing };
}

export interface OrgEmailSnapshot {
  createdAt: Date;
  onboardingCompleted: boolean;
  isDemo: boolean;
  hasAccess: boolean;
  trialEndsAt: Date | null;
  cardCollected: boolean;
  hasStripeSubscription: boolean;
  activeConnectionCount: number;
  /** Onboarding answer: "google-workspace" | "microsoft-365" | "other" | null. */
  identityProvider?: string | null;
  checks: CheckSummary;
  /** Trust portal status is `published`. */
  trustPortalPublished?: boolean;
  /** At least one questionnaire with an answered question. */
  questionnaireAnswered?: boolean;
}

/**
 * Paying = past the trial (or never on one) with a live Stripe subscription.
 * A card-upfront trial that is still running is not paying yet.
 */
export function isPaying(org: OrgEmailSnapshot, now: Date): boolean {
  const trialOver = !org.trialEndsAt || org.trialEndsAt.getTime() <= now.getTime();
  return org.hasAccess && org.cardCollected && org.hasStripeSubscription && trialOver;
}

/**
 * Behaviour emails only go to orgs created after the self-serve launch.
 * Older trials were followed up by hand and some asked not to be mailed
 * again, so the win-back emails must never reach them.
 */
export const BEHAVIOUR_EMAILS_START = new Date('2026-10-28T00:00:00Z');

/** True when the rule for `key` matches this org right now (ignores dedupe). */
export function isEligible(key: BehaviourEmailKey, org: OrgEmailSnapshot, now: Date): boolean {
  // Never mail a demo sandbox. Orgs without a trial date were set up by hand
  // (enterprise, admin-provisioned) and are looked after personally.
  if (org.isDemo || !org.trialEndsAt) return false;
  if (org.createdAt.getTime() < BEHAVIOUR_EMAILS_START.getTime()) return false;
  if (isPaying(org, now)) return false;

  const sinceCreated = now.getTime() - org.createdAt.getTime();
  const sinceTrialEnd = now.getTime() - org.trialEndsAt.getTime();
  const trialRunning = sinceTrialEnd < 0;
  // "2 minutes: connect X" needs a concrete X. Users who answered "other"
  // (Okta, JumpCloud, none) get the checklist and the day-10 summary instead.
  const knowsProvider = org.identityProvider !== 'other';

  const nothingConnected = org.onboardingCompleted && trialRunning && org.activeConnectionCount === 0;
  const inFirstSlot = sinceCreated >= HOUR && sinceCreated < DAY;
  const inSecondSlot = sinceCreated >= DAY && sinceCreated < 3 * DAY;
  const trustDone = org.trustPortalPublished === true;
  const questionnaireDone = org.questionnaireAnswered === true;

  switch (key) {
    case 'trust_1h':
      return nothingConnected && inFirstSlot && !trustDone;
    case 'connect_1h':
      // Fallback for the 1h slot once the trust portal is already live.
      return knowsProvider && nothingConnected && inFirstSlot && trustDone;
    case 'questionnaire_24h':
      return nothingConnected && inSecondSlot && !questionnaireDone;
    case 'connect_24h':
      // Fallback for the 24h slot once a questionnaire is already answered.
      return knowsProvider && nothingConnected && inSecondSlot && questionnaireDone;
    case 'first_fix_d3':
      return (
        org.onboardingCompleted &&
        trialRunning &&
        org.activeConnectionCount > 0 &&
        org.checks.failing > 0 &&
        org.checks.fixed === 0 &&
        sinceCreated >= 3 * DAY &&
        sinceCreated < 4 * DAY
      );
    case 'summary_d10':
      return (
        org.onboardingCompleted &&
        trialRunning &&
        sinceCreated >= 10 * DAY &&
        sinceCreated < 11 * DAY
      );
    case 'winback_d30':
      return sinceTrialEnd >= 30 * DAY && sinceTrialEnd < 32 * DAY;
    case 'winback_d60':
      return sinceTrialEnd >= 60 * DAY && sinceTrialEnd < 62 * DAY;
  }
}

/**
 * The one email to send to this org in this run, or null.
 * At most one email per org per run, highest priority first.
 */
export function selectEmail(params: {
  org: OrgEmailSnapshot;
  alreadySent: ReadonlySet<BehaviourEmailKey>;
  now: Date;
}): BehaviourEmailKey | null {
  const { org, alreadySent, now } = params;
  const isMorningRun = now.getUTCHours() === DAILY_SEND_HOUR_UTC;
  for (const key of BEHAVIOUR_EMAIL_KEYS) {
    if (alreadySent.has(key)) continue;
    const sibling = SLOT_SIBLINGS[key];
    if (sibling && alreadySent.has(sibling)) continue;
    if (DAILY_KEYS.has(key) && !isMorningRun) continue;
    if (isEligible(key, org, now)) return key;
  }
  return null;
}

/** Earliest createdAt / trialEndsAt windows the schedule needs to query. */
export function candidateWindows(now: Date): {
  createdAfter: Date;
  createdBefore: Date;
  trialEndedAfter: Date;
  trialEndedBefore: Date;
} {
  return {
    createdAfter: new Date(now.getTime() - 11 * DAY),
    createdBefore: new Date(now.getTime() - HOUR),
    trialEndedAfter: new Date(now.getTime() - 62 * DAY),
    trialEndedBefore: new Date(now.getTime() - 30 * DAY),
  };
}

/** Integration slugs that count as "identity provider". */
export const IDENTITY_PROVIDER_SLUGS = [
  'google-workspace',
  'microsoft-365',
  'entra-id',
  'okta',
  'jumpcloud',
] as const;

/** Display name + integrations search link for the org's chosen provider. */
export function providerForOrg(identityProvider: string | null | undefined): {
  slug: string;
  name: string;
} {
  if (identityProvider === 'microsoft-365') return { slug: 'microsoft-365', name: 'Microsoft 365' };
  return { slug: 'google-workspace', name: 'Google Workspace' };
}
