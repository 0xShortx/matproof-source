import {
  computeFreshness,
  markVerified,
  sectionsInvalidatedBy,
  type SectionFreshnessMap,
} from './freshness';

const NOW = new Date('2026-07-21T12:00:00.000Z');
const daysAgo = (n: number) =>
  new Date(NOW.getTime() - n * 24 * 60 * 60 * 1000).toISOString();

describe('sectionsInvalidatedBy', () => {
  it('maps a code revision onto the sections it could have affected', () => {
    // This is the gap the ledger deliberately leaves open by rating a lone
    // commit `minor`: a threshold tweak changes behaviour without moving the
    // model registry or the declared metrics.
    const sections = sectionsInvalidatedBy(['code_revision']);
    expect(sections).toContain('performanceLimitations');
    expect(sections).toContain('detailedDescription');
  });

  it('does not invalidate unrelated sections on a code revision', () => {
    const sections = sectionsInvalidatedBy(['code_revision']);
    expect(sections).not.toContain('euDeclaration');
    expect(sections).not.toContain('standardsApplied');
  });

  it('invalidates broadly on a model swap', () => {
    const sections = sectionsInvalidatedBy(['model_identity']);
    expect(sections.length).toBeGreaterThan(
      sectionsInvalidatedBy(['code_revision']).length,
    );
  });

  it('unions the sections when several rules fire', () => {
    const sections = sectionsInvalidatedBy(['accuracy_delta', 'risk_category']);
    expect(sections).toContain('performanceLimitations');
    expect(sections).toContain('standardsApplied');
  });

  it('deduplicates overlapping sections', () => {
    const sections = sectionsInvalidatedBy(['code_revision', 'accuracy_delta']);
    expect(new Set(sections).size).toBe(sections.length);
  });

  it('returns nothing for a rule with no mapping', () => {
    expect(sectionsInvalidatedBy(['unmapped_change'])).toEqual([]);
    expect(sectionsInvalidatedBy([])).toEqual([]);
  });
});

describe('computeFreshness', () => {
  it('treats an unrecorded section as never verified, not fresh', () => {
    const report = computeFreshness({ freshness: {}, policyDays: 90, now: NOW });
    expect(report.neverVerifiedCount).toBe(9);
    expect(report.freshCount).toBe(0);
    expect(report.score).toBe(0);
    expect(report.needsAttention).toBe(true);
  });

  it('marks a recently verified section fresh', () => {
    const freshness: SectionFreshnessMap = {
      generalDescription: { verifiedAt: daysAgo(5), source: 'manual' },
    };
    const report = computeFreshness({ freshness, policyDays: 90, now: NOW });
    const section = report.sections.find((s) => s.section === 'generalDescription');
    expect(section?.status).toBe('fresh');
    expect(section?.ageDays).toBe(5);
  });

  it('marks a section past the policy window stale', () => {
    const freshness: SectionFreshnessMap = {
      performanceLimitations: { verifiedAt: daysAgo(120), source: 'connector:mlflow' },
    };
    const report = computeFreshness({ freshness, policyDays: 90, now: NOW });
    const section = report.sections.find((s) => s.section === 'performanceLimitations');
    expect(section?.status).toBe('stale');
    expect(section?.source).toBe('connector:mlflow');
  });

  it('treats the policy boundary itself as still fresh', () => {
    const freshness: SectionFreshnessMap = {
      generalDescription: { verifiedAt: daysAgo(90), source: 'manual' },
    };
    const report = computeFreshness({ freshness, policyDays: 90, now: NOW });
    expect(report.sections.find((s) => s.section === 'generalDescription')?.status).toBe(
      'fresh',
    );
  });

  it('honours a tightened org policy', () => {
    const freshness: SectionFreshnessMap = {
      generalDescription: { verifiedAt: daysAgo(45), source: 'manual' },
    };
    const strict = computeFreshness({ freshness, policyDays: 30, now: NOW });
    expect(strict.sections.find((s) => s.section === 'generalDescription')?.status).toBe(
      'stale',
    );
  });

  it('lets invalidation override a recent verification', () => {
    // Re-verified this morning is still untrustworthy if the model was swapped
    // this afternoon.
    const freshness: SectionFreshnessMap = {
      performanceLimitations: { verifiedAt: daysAgo(0), source: 'connector:mlflow' },
    };
    const report = computeFreshness({
      freshness,
      policyDays: 90,
      now: NOW,
      invalidated: ['performanceLimitations'],
    });
    const section = report.sections.find((s) => s.section === 'performanceLimitations');
    expect(section?.status).toBe('invalidated');
    expect(report.invalidatedCount).toBe(1);
    expect(report.needsAttention).toBe(true);
  });

  it('does not count an invalidated section as fresh in the score', () => {
    const freshness: SectionFreshnessMap = {
      generalDescription: { verifiedAt: daysAgo(1), source: 'manual' },
      performanceLimitations: { verifiedAt: daysAgo(1), source: 'manual' },
    };
    const report = computeFreshness({
      freshness,
      policyDays: 90,
      now: NOW,
      invalidated: ['performanceLimitations'],
      populatedSections: ['generalDescription', 'performanceLimitations'],
    });
    expect(report.score).toBe(0.5);
  });

  it('scopes the report to populated sections when asked', () => {
    const freshness: SectionFreshnessMap = {
      generalDescription: { verifiedAt: daysAgo(1), source: 'manual' },
    };
    const report = computeFreshness({
      freshness,
      policyDays: 90,
      now: NOW,
      populatedSections: ['generalDescription'],
    });
    expect(report.sections).toHaveLength(1);
    expect(report.score).toBe(1);
    expect(report.needsAttention).toBe(false);
  });

  it('treats a malformed timestamp as unverified rather than fresh', () => {
    // Fail-closed: a corrupt value must never read as currency we do not have.
    const freshness = {
      generalDescription: { verifiedAt: 'not-a-date', source: 'manual' },
    } as unknown as SectionFreshnessMap;
    const report = computeFreshness({ freshness, policyDays: 90, now: NOW });
    expect(report.sections.find((s) => s.section === 'generalDescription')?.status).toBe(
      'never_verified',
    );
  });

  it('handles a null freshness map', () => {
    const report = computeFreshness({ freshness: null, policyDays: 90, now: NOW });
    expect(report.neverVerifiedCount).toBe(9);
  });

  it('reports a perfect score when every section is fresh', () => {
    const freshness: SectionFreshnessMap = {};
    for (const s of [
      'generalDescription',
      'detailedDescription',
      'monitoringControlling',
      'performanceLimitations',
      'riskManagement',
      'changesMade',
      'standardsApplied',
      'euDeclaration',
      'postMarketMonitoring',
    ] as const) {
      freshness[s] = { verifiedAt: daysAgo(1), source: 'manual' };
    }
    const report = computeFreshness({ freshness, policyDays: 90, now: NOW });
    expect(report.score).toBe(1);
    expect(report.needsAttention).toBe(false);
  });

  it('scores zero for an empty scope rather than dividing by zero', () => {
    const report = computeFreshness({
      freshness: {},
      policyDays: 90,
      now: NOW,
      populatedSections: [],
    });
    expect(report.score).toBe(0);
    expect(report.sections).toEqual([]);
  });
});

describe('markVerified', () => {
  it('stamps the given sections without mutating the input', () => {
    const before: SectionFreshnessMap = {
      generalDescription: { verifiedAt: daysAgo(30), source: 'manual' },
    };
    const after = markVerified(before, ['performanceLimitations'], 'connector:mlflow', NOW);

    expect(after.performanceLimitations).toEqual({
      verifiedAt: NOW.toISOString(),
      source: 'connector:mlflow',
    });
    expect(before.performanceLimitations).toBeUndefined();
  });

  it('preserves sections it was not asked to touch', () => {
    const before: SectionFreshnessMap = {
      generalDescription: { verifiedAt: daysAgo(30), source: 'manual' },
    };
    const after = markVerified(before, ['performanceLimitations'], 'manual', NOW);
    expect(after.generalDescription).toEqual(before.generalDescription);
  });

  it('overwrites an older verification for the same section', () => {
    const before: SectionFreshnessMap = {
      generalDescription: { verifiedAt: daysAgo(30), source: 'llm_draft' },
    };
    const after = markVerified(before, ['generalDescription'], 'manual', NOW);
    expect(after.generalDescription?.source).toBe('manual');
    expect(after.generalDescription?.verifiedAt).toBe(NOW.toISOString());
  });

  it('starts from empty when there is no prior map', () => {
    const after = markVerified(null, ['riskManagement'], 'manual', NOW);
    expect(Object.keys(after)).toEqual(['riskManagement']);
  });
});
