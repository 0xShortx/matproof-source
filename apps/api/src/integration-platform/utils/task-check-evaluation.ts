/**
 * Shared task-check evaluation helpers — the single source of truth for how an
 * integration check run is classified and how a compliance task's status is
 * derived from it. Both the scheduled Trigger task and the manual run-check
 * controller import these so the two persist sites can never disagree.
 *
 * Self-heal v1 rationale:
 *   The runtime already gives a 3-way per-check signal:
 *     - 'success' → the check passed.
 *     - 'failed'  → the check produced a real compliance finding (customer side).
 *     - 'error'   → the check body threw (our bug / vendor endpoint changed /
 *                   transient 5xx = an OUR-SIDE problem).
 *   Previously BOTH persist sites stored `error` as `failed`, which flipped the
 *   customer's compliance task red on our-side breakage — a false compliance
 *   failure. v1 holds those as `inconclusive`: hidden from the customer and
 *   queued for us to fix, instead of shown as red.
 *
 * Two dimensions decide a hold:
 *
 *   1. The runtime's own signal. 'error' (the check threw) and 'inconclusive'
 *      (the check ran but observed nothing, so it has no basis for a claim) are
 *      both our-side problems and are held.
 *   2. Whether the integration is dynamic. A DB-authored check is only as good
 *      as the DSL someone wrote last week, so a finding from one is held for
 *      review rather than shown to the customer as a compliance failure. Code
 *      manifests are reviewed in a pull request, so their findings are trusted.
 *      This mirrors upstream, and became necessary here the moment this fork
 *      gained a dynamic-integration substrate.
 */

/** The per-check status produced by the integration runtime. */
export type CheckResultStatus = 'success' | 'failed' | 'error' | 'inconclusive';

/** The status persisted on an IntegrationCheckRun. */
export type PersistedRunStatus = 'success' | 'failed' | 'inconclusive';

/** Why a run failed — mirrors the Prisma `IntegrationCheckFailureClass` enum. */
export type FailureClass = 'execution_error' | 'finding';

/**
 * Decide the per-run status stored on an IntegrationCheckRun. Shared by ALL run
 * paths (scheduled + manual):
 *   - 'success' → 'success'
 *   - 'failed'  (a real compliance finding, customer side) → 'failed' (shown red)
 *   - 'error'   (the check threw, our side / transient)     → 'inconclusive' (held)
 */
export function decideRunStatus(params: {
  resultStatus: CheckResultStatus;
  /** True when the check came from a DynamicIntegration row rather than code. */
  isDynamic?: boolean;
}): PersistedRunStatus {
  if (params.resultStatus === 'success') return 'success';

  // Everything a dynamic integration reports other than success is held. Its
  // definition was authored, not reviewed in a pull request, so a finding is
  // just as likely to be a mistake in the DSL as a real customer problem.
  if (params.isDynamic) return 'inconclusive';

  switch (params.resultStatus) {
    case 'failed':
      return 'failed';
    case 'error':
    case 'inconclusive':
      return 'inconclusive';
    default:
      // Unknown/future status: fail closed to a hold rather than a false red.
      return 'inconclusive';
  }
}

/**
 * Classify WHY a check failed, for the `failureClass` column. Null on success.
 *   - 'error'  → 'execution_error' (our side, held)
 *   - 'failed' → 'finding'         (customer side, shown red)
 */
export function classifyFailure(
  resultStatus: CheckResultStatus,
): FailureClass | null {
  switch (resultStatus) {
    case 'error':
    case 'inconclusive':
      // Observing nothing is our problem to fix, not the customer's to answer.
      return 'execution_error';
    case 'failed':
      return 'finding';
    case 'success':
      return null;
    default:
      return 'execution_error';
  }
}

/**
 * Decide a compliance task's resulting status from its aggregated check results.
 * Canonical rule, shared by the manual and scheduled paths:
 *   - any real (customer-side) failure → 'failed'
 *   - else if anything is HELD (inconclusive/our-side) → null: never declare the
 *     task done while a hold is unresolved (that would hide an unresolved failure
 *     behind a green task), and never flip it red either — leave it unchanged.
 *   - else if the check evaluated anything (a passing result or a finding) → 'done'
 *   - else (nothing evaluated, e.g. an all-held run) → null (leave unchanged).
 */
export function decideTaskStatus(params: {
  /** Count of real, customer-side failing checks (findings). */
  effectiveFailures: number;
  /** Count of held (inconclusive) runs from this evaluation. */
  held: number;
  /** Whether any customer-facing result was evaluated (passing or finding). */
  evaluated: boolean;
}): 'failed' | 'done' | null {
  const { effectiveFailures, held, evaluated } = params;
  if (effectiveFailures > 0) return 'failed';
  if (held > 0) return null;
  if (evaluated) return 'done';
  return null;
}

/**
 * Decide the status for a run that executed MANY checks at once — the manual
 * "run checks" button and any other aggregate path.
 *
 * Aggregating by finding count alone loses the two signals that matter: a check
 * that threw and a check that observed nothing both produce zero findings, and
 * would be stored as `success`. This collapses the per-check statuses with the
 * same rules `decideRunStatus` applies to a single check.
 */
export function decideAggregateRunStatus(params: {
  statuses: CheckResultStatus[];
  isDynamic?: boolean;
}): PersistedRunStatus {
  const { statuses, isDynamic } = params;

  // Nothing ran at all. That is not a pass.
  if (statuses.length === 0) return 'inconclusive';

  // A finding is a measured fact. It stays a finding even when a different check
  // in the same run could not complete: suppressing 70 real problems because one
  // check hit a permission error hides exactly the work the customer needs to do.
  if (statuses.some((s) => s === 'failed')) {
    return decideRunStatus({ resultStatus: 'failed', isDynamic });
  }

  // No findings, but something could not be determined. Hold rather than pass —
  // an all-clear from an incomplete run is the false all-clear this exists to
  // prevent. The held checks are visible on the integration health page.
  if (statuses.some((s) => s === 'error' || s === 'inconclusive')) return 'inconclusive';

  return 'success';
}

/**
 * Decide the status stored on a SYNC run (employees or devices).
 *
 * A sync that produced nothing is the same failure as a check that observed
 * nothing: a syncDefinition reading the wrong field, or a token without
 * directory scope, returns an empty list rather than an error. Storing that as
 * `success` says the directory is in step when nobody was actually read.
 *
 * Zero found is held, not failed — an empty result is our problem to diagnose,
 * and a genuinely empty directory is indistinguishable from a broken definition
 * without looking.
 */
export function decideSyncRunStatus(params: {
  totalFound: number;
  errors: number;
}): PersistedRunStatus {
  if (params.errors > 0) return 'failed';
  if (params.totalFound === 0) return 'inconclusive';
  return 'success';
}
