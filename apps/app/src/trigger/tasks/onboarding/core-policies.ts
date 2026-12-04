/**
 * Core policies are tailored FIRST during onboarding so the user can publish
 * and answer a supplier questionnaire within about a minute, instead of
 * waiting for vendors, risks and all ~40 policies (8-9 minutes).
 *
 * Pure module (no db, no Trigger imports) so the ordering and write rules can
 * be unit tested.
 */

export const MAX_CORE_POLICIES = 5;

/**
 * Topics that common supplier security questionnaires ask about, in priority
 * order. Each topic picks at most one policy. Patterns inside a topic are
 * ordered best match first, so "Information Security & Privacy Governance"
 * beats "Data Security Policy (GDPR)" for the security topic.
 */
const CORE_TOPICS: RegExp[][] = [
  // Information security policy
  [/information security/i, /\bict security policy\b/i, /\bit security\b/i, /\bdata security policy\b/i],
  // Access control
  [/access control/i, /identity and access/i, /least privilege/i, /authentication/i],
  // Incident response
  [/incident response/i, /incident management/i, /breach (notification|response)/i, /incident/i],
  // Backup and business continuity
  [/business continuity/i, /disaster recovery/i, /backup/i, /continuity/i],
  // Vendor management
  [
    /vendor & third-party/i,
    /third-party ict risk/i,
    /supply chain security/i,
    /vendor/i,
    /third-party/i,
    /supplier/i,
    /outsourcing/i,
    /processor/i,
  ],
  // Fallbacks when a framework set lacks one of the topics above
  [/data protection/i, /privacy/i],
  [/acceptable use/i],
  [/encryption|cryptograph/i],
];

export type PolicyRef = { id: string; name: string };

/**
 * Returns the ids of up to `max` core policies, in tailoring order.
 * When no policy matches any topic (for example an ISO 9001 only org), the
 * first policies of the list are used, so the user still gets tailored
 * policies quickly.
 */
export function selectCorePolicyIds(
  policies: PolicyRef[],
  max: number = MAX_CORE_POLICIES,
): string[] {
  if (max <= 0) return [];
  // Stable order (name, then id), so the onboarding job and the publish
  // action pick the same core policies whatever order the db returns.
  policies = [...policies].sort(
    (a, b) => a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id),
  );
  const picked: string[] = [];

  for (const patterns of CORE_TOPICS) {
    if (picked.length >= max) break;
    let match: PolicyRef | undefined;
    for (const pattern of patterns) {
      match = policies.find((p) => !picked.includes(p.id) && pattern.test(p.name));
      if (match) break;
    }
    if (match) picked.push(match.id);
  }

  if (picked.length === 0) {
    return policies.slice(0, Math.min(max, 3)).map((p) => p.id);
  }
  return picked;
}

/** After this, a job that never marked itself complete no longer counts as running. */
export const ONBOARDING_JOB_MAX_MS = 2 * 60 * 60 * 1000;

/**
 * Whether the onboarding job still runs. Shared by the questionnaire publish
 * gate and publishAllPoliciesAction (which publishes only the core policies
 * while it runs).
 */
export function isOnboardingJobRunning(input: {
  triggerJobId: string | null | undefined;
  triggerJobCompleted: boolean;
  orgCreatedAt: Date | null | undefined;
  now?: number;
}): boolean {
  const now = input.now ?? Date.now();
  return (
    !!input.triggerJobId &&
    !input.triggerJobCompleted &&
    !!input.orgCreatedAt &&
    now - input.orgCreatedAt.getTime() < ONBOARDING_JOB_MAX_MS
  );
}

/** Splits the policy list into the core batch and the rest, keeping list order for the rest. */
export function splitCorePolicies(
  policies: PolicyRef[],
  max: number = MAX_CORE_POLICIES,
): { core: PolicyRef[]; rest: PolicyRef[] } {
  const coreIds = selectCorePolicyIds(policies, max);
  const byId = new Map(policies.map((p) => [p.id, p]));
  const core = coreIds.map((id) => byId.get(id)).filter((p): p is PolicyRef => !!p);
  const rest = policies.filter((p) => !coreIds.includes(p.id));
  return { core, rest };
}

/**
 * Where an update-policy run comes from.
 * - `onboarding`: the background setup job. It must never undo what the user
 *   did while it was running (publish, edit).
 * - `manual`: the user pressed "Regenerate". Keeps the old behaviour.
 */
export type TailoringSource = 'onboarding' | 'manual';

export type TailoredWrite =
  /** Write the new content, status stays as it is. */
  | 'overwrite'
  /** Write the new content and mint a new PolicyVersion (policy stays published). */
  | 'overwriteAndVersion'
  /** Leave the policy alone. */
  | 'skip';

/**
 * Decides how the generated content may be written.
 *
 * Onboarding rules:
 * - draft: overwrite (as before; nobody has published it).
 * - published and content still equal to the latest published version: the
 *   user published the generic template while the job ran. Write the tailored
 *   text as a new version, so the version history and the vector sync
 *   (published only, keyed on updatedAt) stay correct.
 * - published but edited after publish, published without a version, or
 *   needs_review: skip. The user's text wins.
 */
export function decideTailoredWrite(params: {
  source: TailoringSource;
  status: 'draft' | 'published' | 'needs_review';
  contentEqualsLatestVersion: boolean;
  hasVersion: boolean;
}): TailoredWrite {
  const { source, status, contentEqualsLatestVersion, hasVersion } = params;
  if (source === 'manual') return 'overwrite';
  if (status === 'draft') return 'overwrite';
  if (status === 'published' && hasVersion && contentEqualsLatestVersion) {
    return 'overwriteAndVersion';
  }
  return 'skip';
}
