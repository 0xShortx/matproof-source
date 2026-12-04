/**
 * Substantial-modification rule engine (EU AI Act Art. 3(23), Art. 43(4), Art. 111).
 *
 * WHY THIS IS A PURE FUNCTION AND NOT AN LLM CALL
 * ----------------------------------------------
 * A verdict here can end up in front of a notified body or a market
 * surveillance authority, who may ask why a given change was — or was not —
 * treated as substantial. The answer has to be reproducible, inspectable and
 * stable over time. So the rules are explicit, deterministic and each cite the
 * article they rest on. The LLM's job is downstream: drafting the Annex IV §6
 * narrative *from* these rows. It never renders the verdict.
 *
 * WHY FAIL-CLOSED
 * ---------------
 * Where a change cannot be assessed deterministically the engine returns
 * `needs_review`, never `none`. Under Art. 111 a high-risk system placed on the
 * market before the applicable date keeps its exemption only while its design
 * is unchanged — so a false "nothing changed" is the error that quietly voids
 * the exemption. That is the expensive direction. Same lesson as F-004
 * (foundation-model matching): in a compliance product, fail-open is wrong.
 *
 * LEGAL CAVEAT (2026-07-21)
 * -------------------------
 * The Digital Omnibus was signed 8 July 2026 but is NOT yet published in the
 * Official Journal. The post-Omnibus wording of Art. 3(23) and Art. 43(4) is
 * therefore unconfirmed. These rules encode the pre-Omnibus text. Re-check
 * against the OJ before relying on them externally — see
 * `plan-living-annex-iv-2026-07-21.md` §2 (finding L-004).
 */

import { AiModificationVerdict } from '@matproof/db';

/**
 * Rule identifiers, persisted in `AiSystemChangeLog.triggeredBy`. Stable
 * strings — they are stored, so renaming one is a data migration.
 */
export type ModificationRuleId =
  | 'intended_purpose'
  | 'risk_category'
  | 'model_identity'
  | 'code_revision'
  | 'training_data'
  | 'training_data_summary'
  | 'accuracy_delta'
  | 'accuracy_metric_set'
  | 'human_oversight'
  | 'gpai_status'
  | 'gpai_compute'
  | 'unmapped_change';

/**
 * The compliance-relevant projection of an AI system at a point in time.
 *
 * Deliberately flat and all-optional so both callers can populate it: the
 * AiSystems service (from AiSystem columns) and the Annex IV service (from
 * connector results + section JSON). A field left `undefined` means "not
 * observed", which is NOT the same as `null` ("observed as empty") — only
 * fields present in BOTH snapshots are compared.
 */
export interface ModificationSnapshot {
  // --- AiSystem columns ---
  purpose?: string | null;
  riskCategory?: string | null;
  annexIiiCategory?: string | null;
  provider?: string | null;
  providerType?: string | null;
  version?: string | null;
  humanOversightType?: string | null;
  isGpaiModel?: boolean | null;
  gpaiHasSystemicRisk?: boolean | null;
  gpaiEstimatedFlops?: string | null;
  gpaiTrainingDataSummary?: string | null;

  // --- Annex IV sections / connector signals ---
  /** Registry identifier: HuggingFace slug, MLflow model version, etc. */
  modelIdentifier?: string | null;
  /** Source repository revision. */
  gitCommitSha?: string | null;
  /** Declared training data sources / provenance. Order-insensitive. */
  trainingDataSources?: string[] | null;
  /** Declared accuracy / robustness metrics, e.g. { accuracy: 0.91, f1: 0.88 }. */
  accuracyMetrics?: Record<string, number> | null;
}

export interface AssessmentContext {
  /**
   * Absolute delta at which a declared performance metric is treated as a
   * substantial change rather than drift (Art. 15 accuracy/robustness).
   * Default 0.02 — two percentage points on a 0..1 metric.
   *
   * This is a policy choice, not a legal constant: the Act sets no numeric
   * threshold. It is surfaced so an org can tighten it to whatever it declared
   * in its own technical documentation.
   */
  accuracyThreshold?: number;
}

export interface ModificationAssessment {
  verdict: AiModificationVerdict;
  triggeredBy: ModificationRuleId[];
  /** Human-readable justification, one sentence per fired rule, citing articles. */
  rationale: string;
  /** Top-level snapshot keys that differ between before and after. */
  changedFields: string[];
}

const DEFAULT_ACCURACY_THRESHOLD = 0.02;

/**
 * Severity lattice. `substantial` outranks `needs_review`: if any rule reaches a
 * definitive substantial verdict, that is the answer and the ambiguity of some
 * other field no longer changes what the provider must do (re-assess under
 * Art. 43(4)).
 */
const SEVERITY_ORDER: AiModificationVerdict[] = [
  AiModificationVerdict.none,
  AiModificationVerdict.minor,
  AiModificationVerdict.needs_review,
  AiModificationVerdict.substantial,
];

function escalate(
  current: AiModificationVerdict,
  next: AiModificationVerdict,
): AiModificationVerdict {
  return SEVERITY_ORDER.indexOf(next) > SEVERITY_ORDER.indexOf(current) ? next : current;
}

/** Every snapshot key the engine knows how to reason about. */
const KNOWN_FIELDS = [
  'purpose',
  'riskCategory',
  'annexIiiCategory',
  'provider',
  'providerType',
  'version',
  'humanOversightType',
  'isGpaiModel',
  'gpaiHasSystemicRisk',
  'gpaiEstimatedFlops',
  'gpaiTrainingDataSummary',
  'modelIdentifier',
  'gitCommitSha',
  'trainingDataSources',
  'accuracyMetrics',
] as const satisfies readonly (keyof ModificationSnapshot)[];

/**
 * Compare two snapshots field by field. Only keys present (not `undefined`) in
 * BOTH snapshots are compared — a field the caller could not observe must not
 * read as a change.
 */
export function diffSnapshots(
  before: ModificationSnapshot,
  after: ModificationSnapshot,
): string[] {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const changed: string[] = [];

  for (const key of keys) {
    const b = before[key as keyof ModificationSnapshot];
    const a = after[key as keyof ModificationSnapshot];
    if (b === undefined || a === undefined) continue;
    if (!valuesEqual(b, a)) changed.push(key);
  }

  return changed.sort();
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null) return false;

  // String[] compared as a SET — reordering training data sources is not a
  // design change, adding or removing one is.
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    const sa = [...a].map(String).sort();
    const sb = [...b].map(String).sort();
    return sa.every((v, i) => v === sb[i]);
  }

  if (typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a as object).sort();
    const kb = Object.keys(b as object).sort();
    if (ka.length !== kb.length || !ka.every((k, i) => k === kb[i])) return false;
    return ka.every((k) =>
      valuesEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]),
    );
  }

  return false;
}

/**
 * Assess whether the transition from `before` to `after` is a substantial
 * modification.
 *
 * `before === null` means the system was just registered — a new system is not
 * a *modification* of anything, so the verdict is `none`. `after === null`
 * means withdrawal from the market, likewise not a design change.
 */
export function assessModification(
  before: ModificationSnapshot | null,
  after: ModificationSnapshot | null,
  ctx: AssessmentContext = {},
): ModificationAssessment {
  if (before === null) {
    return {
      verdict: AiModificationVerdict.none,
      triggeredBy: [],
      rationale:
        'Initial registration of the AI system. Not a modification of an existing design, so Art. 3(23) does not apply.',
      changedFields: [],
    };
  }

  if (after === null) {
    return {
      verdict: AiModificationVerdict.none,
      triggeredBy: [],
      rationale:
        'AI system withdrawn from the register. Withdrawal is not a change in design under Art. 3(23).',
      changedFields: [],
    };
  }

  const changedFields = diffSnapshots(before, after);
  if (changedFields.length === 0) {
    return {
      verdict: AiModificationVerdict.none,
      triggeredBy: [],
      rationale: 'No compliance-relevant field changed.',
      changedFields: [],
    };
  }

  const threshold = ctx.accuracyThreshold ?? DEFAULT_ACCURACY_THRESHOLD;
  const changed = new Set(changedFields);
  const triggeredBy: ModificationRuleId[] = [];
  const reasons: string[] = [];
  const consumed = new Set<string>();
  let verdict: AiModificationVerdict = AiModificationVerdict.none;

  const fire = (
    id: ModificationRuleId,
    severity: AiModificationVerdict,
    reason: string,
    fields: string[],
  ) => {
    triggeredBy.push(id);
    reasons.push(reason);
    verdict = escalate(verdict, severity);
    fields.forEach((f) => consumed.add(f));
  };

  // --- Rule: intended purpose (Art. 3(23)) ---------------------------------
  // A change of intended purpose is explicitly a substantial modification. But
  // whether an edit to free text *is* a change of purpose — as opposed to a
  // wording fix — is a judgement call no deterministic rule can make. So this
  // escalates to human review rather than asserting either answer.
  if (changed.has('purpose')) {
    fire(
      'intended_purpose',
      AiModificationVerdict.needs_review,
      'The intended purpose description changed. A change of intended purpose is a substantial modification under Art. 3(23); confirm whether this edit changes the purpose or only its wording.',
      ['purpose'],
    );
  }

  // --- Rule: risk classification (Chapter III scope) -----------------------
  // Structured enum move, so this is unambiguous.
  if (changed.has('riskCategory') || changed.has('annexIiiCategory')) {
    fire(
      'risk_category',
      AiModificationVerdict.substantial,
      `Risk classification changed (${before.riskCategory ?? 'unset'} -> ${after.riskCategory ?? 'unset'}). This moves the system's obligations under Chapter III and requires re-assessment.`,
      ['riskCategory', 'annexIiiCategory'],
    );
  }

  // --- Rule: model identity (Art. 43(4)) -----------------------------------
  // Swapping the underlying model is the clearest case of a change not
  // foreseen by the original conformity assessment.
  const identityFields = ['modelIdentifier', 'provider', 'providerType', 'version'].filter(
    (f) => changed.has(f),
  );
  if (identityFields.length > 0) {
    fire(
      'model_identity',
      AiModificationVerdict.substantial,
      `The underlying model changed (${identityFields.join(', ')}). A model not covered by the original conformity assessment requires a new assessment under Art. 43(4).`,
      identityFields,
    );
  }

  // --- Rule: code revision -------------------------------------------------
  // Recorded for the Annex IV §6 lifecycle trail, but a commit on its own does
  // not engage Chapter III Section 2. If a commit actually changed the model or
  // its measured behaviour, `modelIdentifier` or `accuracyMetrics` moves too and
  // the stronger rule fires. Treating every commit as reviewable would produce
  // alert fatigue and train users to dismiss the tripwire — which is the one
  // failure mode that would make this feature worthless.
  if (changed.has('gitCommitSha')) {
    fire(
      'code_revision',
      AiModificationVerdict.minor,
      'Source repository revision changed. Recorded for the Annex IV §6 lifecycle record; no Chapter III Section 2 requirement is engaged by a revision alone.',
      ['gitCommitSha'],
    );
  }

  // --- Rule: training data (Art. 10) ---------------------------------------
  if (changed.has('trainingDataSources')) {
    fire(
      'training_data',
      AiModificationVerdict.substantial,
      'The set of training data sources changed. Data governance under Art. 10 is a Chapter III Section 2 requirement, so the original conformity assessment no longer covers the system as built.',
      ['trainingDataSources'],
    );
  }

  // Free-text summary edits are judgement calls, like `purpose`.
  if (changed.has('gpaiTrainingDataSummary')) {
    fire(
      'training_data_summary',
      AiModificationVerdict.needs_review,
      'The Art. 53(1)(d) training data summary changed. Confirm whether the underlying training data changed or only its description.',
      ['gpaiTrainingDataSummary'],
    );
  }

  // --- Rule: declared performance (Art. 15) --------------------------------
  if (changed.has('accuracyMetrics')) {
    const b = before.accuracyMetrics ?? {};
    const a = after.accuracyMetrics ?? {};
    const bKeys = Object.keys(b).sort();
    const aKeys = Object.keys(a).sort();
    const sameMetricSet =
      bKeys.length === aKeys.length && bKeys.every((k, i) => k === aKeys[i]);

    if (!sameMetricSet) {
      // Metrics appearing or disappearing means we can no longer compare like
      // with like — the declared performance profile itself changed shape.
      fire(
        'accuracy_metric_set',
        AiModificationVerdict.needs_review,
        `The set of declared performance metrics changed (${bKeys.join(', ') || 'none'} -> ${aKeys.join(', ') || 'none'}). Art. 15 requires declared accuracy and robustness levels; confirm the technical documentation still reflects what is measured.`,
        ['accuracyMetrics'],
      );
    } else {
      const breaches = bKeys
        .map((k) => ({ metric: k, delta: Math.abs((a[k] ?? 0) - (b[k] ?? 0)) }))
        .filter(({ delta }) => delta > threshold);

      if (breaches.length > 0) {
        const detail = breaches
          .map(({ metric, delta }) => `${metric} by ${delta.toFixed(4)}`)
          .join(', ');
        fire(
          'accuracy_delta',
          AiModificationVerdict.substantial,
          `Declared performance moved beyond the ${threshold} threshold (${detail}). The accuracy and robustness levels declared under Art. 15 no longer match the assessed system.`,
          ['accuracyMetrics'],
        );
      } else {
        fire(
          'accuracy_delta',
          AiModificationVerdict.minor,
          `Declared performance moved within the ${threshold} threshold. Recorded as drift; the Art. 15 declaration still holds.`,
          ['accuracyMetrics'],
        );
      }
    }
  }

  // --- Rule: human oversight (Art. 14) -------------------------------------
  if (changed.has('humanOversightType')) {
    fire(
      'human_oversight',
      AiModificationVerdict.substantial,
      `Human oversight arrangement changed (${before.humanOversightType ?? 'unset'} -> ${after.humanOversightType ?? 'unset'}). Art. 14 oversight measures are part of the assessed design.`,
      ['humanOversightType'],
    );
  }

  // --- Rule: GPAI status (Art. 51-55) --------------------------------------
  const gpaiFields = ['isGpaiModel', 'gpaiHasSystemicRisk'].filter((f) => changed.has(f));
  if (gpaiFields.length > 0) {
    fire(
      'gpai_status',
      AiModificationVerdict.substantial,
      `GPAI classification changed (${gpaiFields.join(', ')}). This changes which Art. 51-55 obligations apply.`,
      gpaiFields,
    );
  }

  // Compute estimates are free-text (e.g. ">10^25"), so they cannot be
  // compared numerically with confidence — the 10^25 FLOP systemic-risk
  // presumption in Art. 51(2) is too consequential to decide on string parsing.
  if (changed.has('gpaiEstimatedFlops')) {
    fire(
      'gpai_compute',
      AiModificationVerdict.needs_review,
      `Estimated training compute changed (${before.gpaiEstimatedFlops ?? 'unset'} -> ${after.gpaiEstimatedFlops ?? 'unset'}). Confirm whether the Art. 51(2) systemic-risk presumption (10^25 FLOP) is now engaged.`,
      ['gpaiEstimatedFlops'],
    );
  }

  // --- Fail-closed backstop ------------------------------------------------
  // Any changed field no rule consumed — including a field added to the
  // snapshot type later without a matching rule — surfaces for human review
  // rather than being silently ignored.
  const unmapped = changedFields.filter((f) => !consumed.has(f));
  if (unmapped.length > 0) {
    fire(
      'unmapped_change',
      AiModificationVerdict.needs_review,
      `Fields changed that no rule covers (${unmapped.join(', ')}). Assessed manually so the change is not silently treated as immaterial.`,
      unmapped,
    );
  }

  return {
    verdict,
    triggeredBy,
    rationale: reasons.join(' '),
    changedFields,
  };
}

/**
 * Whether a verdict should block the Annex IV document (drive it to
 * `needs_update`) until a human has signed it off.
 */
export function requiresReview(verdict: AiModificationVerdict): boolean {
  return (
    verdict === AiModificationVerdict.substantial ||
    verdict === AiModificationVerdict.needs_review
  );
}

/** Every field name the engine knows about — exported for callers building snapshots. */
export const TRACKED_FIELDS: readonly string[] = KNOWN_FIELDS;
