import { generateArt9RiskFile, type AiSystemInput, type RiskInput } from './art9-risk-file';

const NOW = new Date('2026-07-21T12:00:00.000Z');

const system = (overrides: Partial<AiSystemInput> = {}): AiSystemInput => ({
  id: 'ais_1',
  name: 'Hiring Screener',
  purpose: 'Ranks candidates for recruiter review.',
  riskCategory: 'high_risk',
  annexIiiCategory: 'employment_workers',
  humanOversightType: 'human_in_the_loop',
  postMarketMonitoringEnabled: true,
  lastMonitoringReviewAt: new Date('2026-06-01T00:00:00.000Z'),
  ...overrides,
});

const risk = (overrides: Partial<RiskInput> = {}): RiskInput => ({
  id: 'rsk_1',
  title: 'Selection bias against protected groups',
  description: 'Historical hiring data may encode discriminatory patterns.',
  category: 'operations',
  status: 'closed',
  likelihood: 'likely',
  impact: 'major',
  residualLikelihood: 'unlikely',
  residualImpact: 'moderate',
  treatmentStrategy: 'mitigate',
  treatmentStrategyDescription: 'Reweighting plus quarterly disparate-impact testing.',
  ...overrides,
});

describe('generateArt9RiskFile', () => {
  it('maps risks onto the Art. 9(2)(a) identified-risk list', () => {
    const file = generateArt9RiskFile({ aiSystem: system(), risks: [risk()], now: NOW });
    expect(file.identifiedRisks).toHaveLength(1);
    expect(file.identifiedRisks[0].riskId).toBe('rsk_1');
    expect(file.identifiedRisks[0].grossImpact).toBe('major');
  });

  it('groups measures by the Art. 9(5) hierarchy', () => {
    const file = generateArt9RiskFile({
      aiSystem: system(),
      risks: [
        risk({ id: 'r1', treatmentStrategy: 'avoid' }),
        risk({ id: 'r2', treatmentStrategy: 'mitigate' }),
        risk({ id: 'r3', treatmentStrategy: 'transfer' }),
        risk({ id: 'r4', treatmentStrategy: 'accept' }),
      ],
      now: NOW,
    });

    expect(file.measures.design_elimination.map((e) => e.riskId)).toEqual(['r1']);
    expect(file.measures.mitigation_control.map((e) => e.riskId)).toEqual(['r2', 'r3']);
    expect(file.measures.accepted.map((e) => e.riskId)).toEqual(['r4']);
  });

  it('flags a treatment that did not reduce residual risk', () => {
    // Art. 9(5) presumes the measure had an effect.
    const file = generateArt9RiskFile({
      aiSystem: system(),
      risks: [
        risk({
          treatmentStrategy: 'mitigate',
          likelihood: 'likely',
          impact: 'major',
          residualLikelihood: 'likely',
          residualImpact: 'major',
        }),
      ],
      now: NOW,
    });

    expect(file.identifiedRisks[0].treatmentIneffective).toBe(true);
    expect(file.gaps.map((g) => g.code)).toContain('residual_risk_not_reduced');
    expect(file.residualRisk.unreducedCount).toBe(1);
  });

  it('does not flag an accepted risk as an ineffective treatment', () => {
    const file = generateArt9RiskFile({
      aiSystem: system(),
      risks: [
        risk({
          treatmentStrategy: 'accept',
          residualLikelihood: 'likely',
          residualImpact: 'major',
          treatmentStrategyDescription: null,
        }),
      ],
      now: NOW,
    });
    expect(file.identifiedRisks[0].treatmentIneffective).toBe(false);
    expect(file.gaps.map((g) => g.code)).not.toContain('residual_risk_not_reduced');
  });

  it('flags a missing treatment description', () => {
    const file = generateArt9RiskFile({
      aiSystem: system(),
      risks: [risk({ treatmentStrategyDescription: null })],
      now: NOW,
    });
    const gap = file.gaps.find((g) => g.code === 'missing_treatment_description');
    expect(gap?.clause).toBe('Art. 9(2)(d)');
    expect(gap?.riskIds).toEqual(['rsk_1']);
  });

  it('does not require a description for an accepted risk', () => {
    const file = generateArt9RiskFile({
      aiSystem: system(),
      risks: [risk({ treatmentStrategy: 'accept', treatmentStrategyDescription: null })],
      now: NOW,
    });
    expect(file.gaps.map((g) => g.code)).not.toContain('missing_treatment_description');
  });

  it('reports an empty risk register as an Art. 9(2)(a) gap', () => {
    const file = generateArt9RiskFile({ aiSystem: system(), risks: [], now: NOW });
    expect(file.gaps.map((g) => g.code)).toContain('no_risks_identified');
    expect(file.completeness).toBeLessThan(1);
  });

  it('flags open risks against the continuous-process duty', () => {
    const file = generateArt9RiskFile({
      aiSystem: system(),
      risks: [risk({ status: 'open' })],
      now: NOW,
    });
    expect(file.gaps.map((g) => g.code)).toContain('open_risks_outstanding');
  });

  it('flags disabled post-market monitoring', () => {
    const file = generateArt9RiskFile({
      aiSystem: system({ postMarketMonitoringEnabled: false }),
      risks: [risk()],
      now: NOW,
    });
    expect(file.gaps.map((g) => g.code)).toContain('post_market_monitoring_disabled');
    expect(file.postMarketDerived.feedsRiskManagement).toBe(false);
  });

  it('distinguishes monitoring enabled-but-never-reviewed', () => {
    const file = generateArt9RiskFile({
      aiSystem: system({ lastMonitoringReviewAt: null }),
      risks: [risk()],
      now: NOW,
    });
    expect(file.gaps.map((g) => g.code)).toContain('no_post_market_review_yet');
    expect(file.gaps.map((g) => g.code)).not.toContain('post_market_monitoring_disabled');
    expect(file.postMarketDerived.feedsRiskManagement).toBe(false);
  });

  it('detects a vulnerable-groups assessment from risk text', () => {
    const file = generateArt9RiskFile({
      aiSystem: system(),
      risks: [risk({ description: 'Adverse impact on applicants under 18.' })],
      now: NOW,
    });
    expect(file.vulnerableGroups.assessed).toBe(true);
    expect(file.vulnerableGroups.relatedRiskIds).toEqual(['rsk_1']);
    expect(file.gaps.map((g) => g.code)).not.toContain('vulnerable_groups_not_assessed');
  });

  it('flags Art. 9(9) when nothing mentions vulnerable groups', () => {
    const file = generateArt9RiskFile({ aiSystem: system(), risks: [risk()], now: NOW });
    const gap = file.gaps.find((g) => g.code === 'vulnerable_groups_not_assessed');
    expect(gap?.clause).toBe('Art. 9(9)');
  });

  it('detects a foreseeable-misuse assessment', () => {
    const withMisuse = generateArt9RiskFile({
      aiSystem: system(),
      risks: [risk({ title: 'Foreseeable misuse as a sole decision-maker' })],
      now: NOW,
    });
    expect(withMisuse.intendedUseAndMisuse.foreseeableMisuseAssessed).toBe(true);

    const without = generateArt9RiskFile({
      aiSystem: system(),
      risks: [risk()],
      now: NOW,
    });
    expect(without.intendedUseAndMisuse.foreseeableMisuseAssessed).toBe(false);
  });

  it('reports the highest residual exposure', () => {
    const file = generateArt9RiskFile({
      aiSystem: system(),
      risks: [
        risk({ id: 'low', residualLikelihood: 'very_unlikely', residualImpact: 'minor' }),
        risk({ id: 'high', residualLikelihood: 'very_likely', residualImpact: 'severe' }),
      ],
      now: NOW,
    });
    expect(file.residualRisk.highestResidualLikelihood).toBe('very_likely');
    expect(file.residualRisk.highestResidualImpact).toBe('severe');
  });

  it('ranks an unrecognised severity highest rather than lowest', () => {
    // An unknown value must surface, never read as "no risk".
    const file = generateArt9RiskFile({
      aiSystem: system(),
      risks: [
        risk({ id: 'known', residualLikelihood: 'very_likely', residualImpact: 'severe' }),
        risk({ id: 'unknown', residualLikelihood: 'bogus', residualImpact: 'bogus' }),
      ],
      now: NOW,
    });
    expect(file.residualRisk.highestResidualLikelihood).toBe('bogus');
  });

  it('reaches full completeness when every clause check passes', () => {
    const file = generateArt9RiskFile({
      aiSystem: system(),
      risks: [
        risk({
          status: 'closed',
          description: 'Foreseeable misuse harming vulnerable applicants under 18.',
        }),
      ],
      now: NOW,
    });
    expect(file.gaps).toEqual([]);
    expect(file.completeness).toBe(1);
  });

  it('stamps the generation time', () => {
    const file = generateArt9RiskFile({ aiSystem: system(), risks: [], now: NOW });
    expect(file.generatedAt).toBe(NOW.toISOString());
  });
});
