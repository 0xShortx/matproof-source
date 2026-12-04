import {
  formatMappedControls,
  relevantFrameworkControls,
} from './cloud-posture-control-mapping';

describe('relevantFrameworkControls', () => {
  it('keeps only Matproof-supported frameworks and normalizes names', () => {
    const out = relevantFrameworkControls([
      { name: 'ISO27001-2013', control: 'A.8.9' },
      { name: 'SOC2', control: 'CC6.1' },
      { name: 'GDPR', control: 'article_25' },
      { name: 'PCI-3.2.1', control: '1.2' },
      // noise — must be dropped:
      { name: 'MITRE-ATTACK', control: 'T1078' },
      { name: 'CIS-1.4', control: '1.8' },
      { name: 'AWS-Foundational-Security-Best-Practices', control: 'IAM.7' },
      { name: 'CISA', control: 'your-systems-3' },
    ]);
    const pairs = out.map((c) => `${c.framework}:${c.control}`);
    expect(pairs).toContain('ISO 27001:A.8.9');
    expect(pairs).toContain('SOC 2:CC6.1');
    expect(pairs).toContain('GDPR:article_25');
    expect(pairs).toContain('PCI DSS:1.2');
    expect(pairs.some((p) => p.startsWith('MITRE'))).toBe(false);
    expect(pairs.some((p) => p.includes('CIS'))).toBe(false);
  });

  it('de-duplicates and respects the limit', () => {
    const dupes = Array.from({ length: 20 }, () => ({
      name: 'ISO27001-2013',
      control: 'A.8.9',
    }));
    const out = relevantFrameworkControls(dupes, 12);
    expect(out).toHaveLength(1); // de-duped
  });

  it('handles empty/null input', () => {
    expect(relevantFrameworkControls(null)).toEqual([]);
    expect(relevantFrameworkControls([])).toEqual([]);
  });
});

describe('formatMappedControls', () => {
  it('groups controls by framework into one line', () => {
    const line = formatMappedControls([
      { framework: 'ISO 27001', control: 'A.8.9' },
      { framework: 'ISO 27001', control: 'A.5.15' },
      { framework: 'SOC 2', control: 'CC6.1' },
    ]);
    expect(line).toBe('Maps to: ISO 27001 A.8.9, A.5.15 · SOC 2 CC6.1');
  });

  it('returns null for no controls', () => {
    expect(formatMappedControls([])).toBeNull();
  });
});
