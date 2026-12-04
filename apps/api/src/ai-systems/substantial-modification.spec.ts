import { AiModificationVerdict } from '@matproof/db';
import {
  assessModification,
  diffSnapshots,
  requiresReview,
  type ModificationSnapshot,
} from './substantial-modification';

/**
 * A baseline high-risk system: Annex III employment screening, provider-side,
 * human-in-the-loop, with declared Art. 15 metrics.
 */
const BASE: ModificationSnapshot = {
  purpose: 'Screens job applications and ranks candidates for recruiter review.',
  riskCategory: 'high_risk',
  annexIiiCategory: 'employment_workers',
  provider: 'Acme AI',
  providerType: 'in_house',
  version: '2.1.0',
  humanOversightType: 'human_in_the_loop',
  isGpaiModel: false,
  gpaiHasSystemicRisk: false,
  gpaiEstimatedFlops: null,
  gpaiTrainingDataSummary: null,
  modelIdentifier: 'acme/screener-v2',
  gitCommitSha: 'abc1234',
  trainingDataSources: ['internal-ats-2019-2024', 'public-onet'],
  accuracyMetrics: { accuracy: 0.91, f1: 0.88 },
};

const change = (patch: Partial<ModificationSnapshot>): ModificationSnapshot => ({
  ...BASE,
  ...patch,
});

describe('diffSnapshots', () => {
  it('reports no change for an identical snapshot', () => {
    expect(diffSnapshots(BASE, { ...BASE })).toEqual([]);
  });

  it('ignores fields that are unobserved on either side', () => {
    // The AiSystems service cannot populate connector-only fields; their
    // absence must not read as a change.
    const partial: ModificationSnapshot = { purpose: BASE.purpose };
    expect(diffSnapshots(partial, { purpose: BASE.purpose })).toEqual([]);
    expect(diffSnapshots(BASE, partial)).toEqual([]);
  });

  it('treats training data sources as a set, not a list', () => {
    const reordered = change({ trainingDataSources: ['public-onet', 'internal-ats-2019-2024'] });
    expect(diffSnapshots(BASE, reordered)).toEqual([]);
  });

  it('detects added or removed training data sources', () => {
    const added = change({
      trainingDataSources: ['internal-ats-2019-2024', 'public-onet', 'scraped-linkedin'],
    });
    expect(diffSnapshots(BASE, added)).toEqual(['trainingDataSources']);
  });

  it('compares metric objects structurally', () => {
    expect(diffSnapshots(BASE, change({ accuracyMetrics: { accuracy: 0.91, f1: 0.88 } }))).toEqual(
      [],
    );
    expect(diffSnapshots(BASE, change({ accuracyMetrics: { accuracy: 0.5, f1: 0.88 } }))).toEqual([
      'accuracyMetrics',
    ]);
  });

  it('distinguishes null from a value', () => {
    expect(diffSnapshots(BASE, change({ version: null }))).toEqual(['version']);
  });
});

describe('assessModification — lifecycle edges', () => {
  it('treats initial registration as not a modification', () => {
    const result = assessModification(null, BASE);
    expect(result.verdict).toBe(AiModificationVerdict.none);
    expect(result.triggeredBy).toEqual([]);
    expect(result.rationale).toMatch(/Art\. 3\(23\)/);
  });

  it('treats withdrawal as not a modification', () => {
    const result = assessModification(BASE, null);
    expect(result.verdict).toBe(AiModificationVerdict.none);
    expect(result.triggeredBy).toEqual([]);
  });

  it('returns none when nothing changed', () => {
    const result = assessModification(BASE, { ...BASE });
    expect(result.verdict).toBe(AiModificationVerdict.none);
    expect(result.changedFields).toEqual([]);
  });
});

describe('assessModification — substantial rules', () => {
  it('flags a risk classification change as substantial', () => {
    const result = assessModification(BASE, change({ riskCategory: 'limited_risk' }));
    expect(result.verdict).toBe(AiModificationVerdict.substantial);
    expect(result.triggeredBy).toContain('risk_category');
    expect(result.rationale).toMatch(/Chapter III/);
  });

  it('flags an Annex III category change as substantial', () => {
    const result = assessModification(BASE, change({ annexIiiCategory: 'education_vocational' }));
    expect(result.verdict).toBe(AiModificationVerdict.substantial);
    expect(result.triggeredBy).toContain('risk_category');
  });

  it('flags a model swap as substantial and cites Art. 43(4)', () => {
    const result = assessModification(BASE, change({ modelIdentifier: 'acme/screener-v3' }));
    expect(result.verdict).toBe(AiModificationVerdict.substantial);
    expect(result.triggeredBy).toContain('model_identity');
    expect(result.rationale).toMatch(/Art\. 43\(4\)/);
  });

  it('flags a provider change as substantial', () => {
    const result = assessModification(BASE, change({ provider: 'OtherCorp' }));
    expect(result.verdict).toBe(AiModificationVerdict.substantial);
    expect(result.triggeredBy).toContain('model_identity');
  });

  it('flags a training data source change as substantial and cites Art. 10', () => {
    const result = assessModification(
      BASE,
      change({ trainingDataSources: ['internal-ats-2019-2024'] }),
    );
    expect(result.verdict).toBe(AiModificationVerdict.substantial);
    expect(result.triggeredBy).toContain('training_data');
    expect(result.rationale).toMatch(/Art\. 10/);
  });

  it('flags a human oversight change as substantial and cites Art. 14', () => {
    const result = assessModification(BASE, change({ humanOversightType: 'human_on_the_loop' }));
    expect(result.verdict).toBe(AiModificationVerdict.substantial);
    expect(result.triggeredBy).toContain('human_oversight');
    expect(result.rationale).toMatch(/Art\. 14/);
  });

  it('flags a GPAI status change as substantial', () => {
    const result = assessModification(BASE, change({ isGpaiModel: true }));
    expect(result.verdict).toBe(AiModificationVerdict.substantial);
    expect(result.triggeredBy).toContain('gpai_status');
  });

  it('flags a systemic-risk flag change as substantial', () => {
    const result = assessModification(BASE, change({ gpaiHasSystemicRisk: true }));
    expect(result.verdict).toBe(AiModificationVerdict.substantial);
    expect(result.triggeredBy).toContain('gpai_status');
  });
});

describe('assessModification — Art. 15 performance', () => {
  it('treats a metric move beyond the threshold as substantial', () => {
    const result = assessModification(BASE, change({ accuracyMetrics: { accuracy: 0.85, f1: 0.88 } }));
    expect(result.verdict).toBe(AiModificationVerdict.substantial);
    expect(result.triggeredBy).toContain('accuracy_delta');
    expect(result.rationale).toMatch(/Art\. 15/);
  });

  it('treats a metric move within the threshold as minor drift', () => {
    const result = assessModification(BASE, change({ accuracyMetrics: { accuracy: 0.9, f1: 0.88 } }));
    expect(result.verdict).toBe(AiModificationVerdict.minor);
    expect(result.triggeredBy).toContain('accuracy_delta');
  });

  it('honours a tightened org-specific threshold', () => {
    const tightened = assessModification(
      BASE,
      change({ accuracyMetrics: { accuracy: 0.9, f1: 0.88 } }),
      { accuracyThreshold: 0.005 },
    );
    expect(tightened.verdict).toBe(AiModificationVerdict.substantial);
  });

  it('escalates to review when the metric set itself changes shape', () => {
    const result = assessModification(
      BASE,
      change({ accuracyMetrics: { accuracy: 0.91, f1: 0.88, auc: 0.94 } }),
    );
    expect(result.verdict).toBe(AiModificationVerdict.needs_review);
    expect(result.triggeredBy).toContain('accuracy_metric_set');
  });

  it('detects degradation and improvement alike', () => {
    // An unexplained jump is as much a documentation problem as a drop.
    const improved = assessModification(
      BASE,
      change({ accuracyMetrics: { accuracy: 0.99, f1: 0.88 } }),
    );
    expect(improved.verdict).toBe(AiModificationVerdict.substantial);
  });
});

describe('assessModification — fail-closed behaviour', () => {
  it('escalates a free-text purpose edit to review rather than guessing', () => {
    const result = assessModification(
      BASE,
      change({ purpose: 'Screens job applications and ranks candidates for hiring managers.' }),
    );
    expect(result.verdict).toBe(AiModificationVerdict.needs_review);
    expect(result.triggeredBy).toContain('intended_purpose');
    expect(result.rationale).toMatch(/Art\. 3\(23\)/);
  });

  it('escalates a training data summary edit to review', () => {
    const result = assessModification(BASE, change({ gpaiTrainingDataSummary: 'Updated wording.' }));
    expect(result.verdict).toBe(AiModificationVerdict.needs_review);
    expect(result.triggeredBy).toContain('training_data_summary');
  });

  it('escalates a compute estimate change to review instead of parsing the string', () => {
    const result = assessModification(BASE, change({ gpaiEstimatedFlops: '>10^25' }));
    expect(result.verdict).toBe(AiModificationVerdict.needs_review);
    expect(result.triggeredBy).toContain('gpai_compute');
    expect(result.rationale).toMatch(/10\^25/);
  });

  it('never returns none for a field no rule covers', () => {
    // Simulates a snapshot field added later without a matching rule.
    const before = { ...BASE, futureField: 'a' } as ModificationSnapshot;
    const after = { ...BASE, futureField: 'b' } as ModificationSnapshot;
    const result = assessModification(before, after);
    expect(result.verdict).toBe(AiModificationVerdict.needs_review);
    expect(result.triggeredBy).toContain('unmapped_change');
  });
});

describe('assessModification — severity aggregation', () => {
  it('reports substantial when a definitive rule fires alongside an ambiguous one', () => {
    // Purpose alone is needs_review; a model swap is definitively substantial.
    const result = assessModification(
      BASE,
      change({ purpose: 'Different purpose.', modelIdentifier: 'acme/screener-v3' }),
    );
    expect(result.verdict).toBe(AiModificationVerdict.substantial);
    expect(result.triggeredBy).toEqual(
      expect.arrayContaining(['intended_purpose', 'model_identity']),
    );
  });

  it('does not let a minor rule mask a substantial one', () => {
    const result = assessModification(
      BASE,
      change({ gitCommitSha: 'def5678', humanOversightType: 'none' }),
    );
    expect(result.verdict).toBe(AiModificationVerdict.substantial);
  });

  it('keeps a lone commit at minor to avoid alert fatigue', () => {
    const result = assessModification(BASE, change({ gitCommitSha: 'def5678' }));
    expect(result.verdict).toBe(AiModificationVerdict.minor);
    expect(result.triggeredBy).toEqual(['code_revision']);
  });

  it('collects every changed field regardless of verdict', () => {
    const result = assessModification(
      BASE,
      change({ gitCommitSha: 'def5678', version: '2.2.0' }),
    );
    expect(result.changedFields).toEqual(['gitCommitSha', 'version']);
  });

  it('produces a rationale sentence for every fired rule', () => {
    const result = assessModification(
      BASE,
      change({ riskCategory: 'limited_risk', humanOversightType: 'none' }),
    );
    expect(result.triggeredBy).toHaveLength(2);
    expect(result.rationale.split('. ').length).toBeGreaterThanOrEqual(2);
  });
});

describe('requiresReview', () => {
  it('blocks on substantial and needs_review', () => {
    expect(requiresReview(AiModificationVerdict.substantial)).toBe(true);
    expect(requiresReview(AiModificationVerdict.needs_review)).toBe(true);
  });

  it('does not block on none or minor', () => {
    expect(requiresReview(AiModificationVerdict.none)).toBe(false);
    expect(requiresReview(AiModificationVerdict.minor)).toBe(false);
  });
});
