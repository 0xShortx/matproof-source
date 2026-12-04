import { generateArt12LoggingSpec, type Art12SystemInput } from './art12-logging-spec';

const NOW = new Date('2026-07-21T12:00:00.000Z');

const system = (overrides: Partial<Art12SystemInput> = {}): Art12SystemInput => ({
  id: 'ais_1',
  name: 'Hiring Screener',
  riskCategory: 'high_risk',
  annexIiiCategory: 'employment_workers',
  humanOversightType: 'human_in_the_loop',
  postMarketMonitoringEnabled: true,
  ...overrides,
});

describe('generateArt12LoggingSpec', () => {
  it('specifies the four base events for a high-risk system', () => {
    const spec = generateArt12LoggingSpec({ aiSystem: system(), now: NOW });
    expect(spec.applicable).toBe(true);
    expect(spec.events.map((e) => e.key)).toEqual([
      'risk_situation',
      'substantial_modification',
      'post_market_monitoring',
      'operation_monitoring',
    ]);
  });

  it('cites the clause behind each event', () => {
    const spec = generateArt12LoggingSpec({ aiSystem: system(), now: NOW });
    expect(spec.events.every((e) => /^Art\. 12\(/.test(e.clause))).toBe(true);
  });

  it('generates nothing for a system that is not high-risk', () => {
    // Art. 12 is a Chapter III Section 2 duty.
    const spec = generateArt12LoggingSpec({
      aiSystem: system({ riskCategory: 'limited_risk' }),
      now: NOW,
    });
    expect(spec.applicable).toBe(false);
    expect(spec.events).toEqual([]);
    expect(spec.gaps.map((g) => g.code)).toContain('not_high_risk');
  });

  it('adds the Art. 12(3) minimum set for biometric systems', () => {
    const spec = generateArt12LoggingSpec({
      aiSystem: system({ annexIiiCategory: 'biometric' }),
      now: NOW,
    });
    expect(spec.events.map((e) => e.key)).toEqual(
      expect.arrayContaining([
        'usage_period',
        'reference_database',
        'matched_input_data',
        'verifying_persons',
      ]),
    );
  });

  it('declares that Art. 12(3) scope is narrower than our category', () => {
    // Our enum covers Annex III point 1 as a whole; Art. 12(3) applies to
    // point 1(a). We must not assert the narrower scope on the provider's
    // behalf, so the events are included and the ambiguity is surfaced.
    const spec = generateArt12LoggingSpec({
      aiSystem: system({ annexIiiCategory: 'biometric' }),
      now: NOW,
    });
    const gap = spec.gaps.find((g) => g.code === 'biometric_scope_unconfirmed');
    expect(gap?.detail).toMatch(/point 1\(a\)/);
  });

  it('does not add biometric events for a non-biometric system', () => {
    const spec = generateArt12LoggingSpec({ aiSystem: system(), now: NOW });
    expect(spec.events.map((e) => e.key)).not.toContain('usage_period');
    expect(spec.gaps.map((g) => g.code)).not.toContain('biometric_scope_unconfirmed');
  });

  it('states the Art. 19 six-month retention floor', () => {
    const spec = generateArt12LoggingSpec({ aiSystem: system(), now: NOW });
    expect(spec.retention.minimumMonths).toBe(6);
    expect(spec.retention.basis).toMatch(/Art\. 19\(1\)/);
  });

  it('records the deployer duty alongside the provider duty', () => {
    const spec = generateArt12LoggingSpec({ aiSystem: system(), now: NOW });
    expect(spec.responsibilities.deployer).toMatch(/Art\. 26\(6\)/);
    expect(spec.responsibilities.provider).toMatch(/Art\. 19\(1\)/);
    expect(spec.retention.deployerDutyMonths).toBe(6);
  });

  it('flags disabled post-market monitoring', () => {
    const spec = generateArt12LoggingSpec({
      aiSystem: system({ postMarketMonitoringEnabled: false }),
      now: NOW,
    });
    expect(spec.gaps.map((g) => g.code)).toContain('post_market_monitoring_disabled');
  });

  it('flags an undefined human oversight arrangement', () => {
    for (const oversight of [null, 'none']) {
      const spec = generateArt12LoggingSpec({
        aiSystem: system({ humanOversightType: oversight }),
        now: NOW,
      });
      expect(spec.gaps.map((g) => g.code)).toContain('human_oversight_undefined');
    }
  });

  it('reports no gaps for a fully configured high-risk system', () => {
    const spec = generateArt12LoggingSpec({ aiSystem: system(), now: NOW });
    expect(spec.gaps).toEqual([]);
  });

  it('does not raise high-risk-specific gaps for an out-of-scope system', () => {
    const spec = generateArt12LoggingSpec({
      aiSystem: system({
        riskCategory: 'minimal_risk',
        postMarketMonitoringEnabled: false,
        humanOversightType: 'none',
      }),
      now: NOW,
    });
    expect(spec.gaps.map((g) => g.code)).toEqual(['not_high_risk']);
  });

  it('stamps the generation time', () => {
    const spec = generateArt12LoggingSpec({ aiSystem: system(), now: NOW });
    expect(spec.generatedAt).toBe(NOW.toISOString());
  });
});
