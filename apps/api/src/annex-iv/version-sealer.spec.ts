import {
  ANNEX_IV_SECTIONS,
  canonicalise,
  computeContentHash,
  emptySections,
  extractSections,
  verifyIntegrity,
} from './version-sealer';

describe('canonicalise', () => {
  it('is insensitive to object key order', () => {
    // Postgres jsonb does not preserve insertion order, so a hash that depended
    // on key order would change across a write/read cycle for identical content.
    expect(canonicalise({ b: 1, a: 2 })).toBe(canonicalise({ a: 2, b: 1 }));
  });

  it('sorts keys at every depth', () => {
    const x = { outer: { z: 1, a: { n: 2, m: 3 } } };
    const y = { outer: { a: { m: 3, n: 2 }, z: 1 } };
    expect(canonicalise(x)).toBe(canonicalise(y));
  });

  it('preserves array order', () => {
    // §6 lists changes chronologically; sorting would destroy meaning.
    expect(canonicalise(['b', 'a'])).not.toBe(canonicalise(['a', 'b']));
  });

  it('sorts keys inside array elements', () => {
    expect(canonicalise([{ b: 1, a: 2 }])).toBe(canonicalise([{ a: 2, b: 1 }]));
  });

  it('distinguishes null from absent', () => {
    expect(canonicalise({ a: null })).not.toBe(canonicalise({}));
  });

  it('handles primitives and null at the root', () => {
    expect(canonicalise(null)).toBe('null');
    expect(canonicalise(42)).toBe('42');
    expect(canonicalise('x')).toBe('"x"');
  });
});

describe('computeContentHash', () => {
  const sections = { generalDescription: { name: 'Screener' }, riskManagement: null };

  it('is stable for identical content', () => {
    expect(computeContentHash(sections, null)).toBe(computeContentHash(sections, null));
  });

  it('is stable across key reordering', () => {
    const reordered = { riskManagement: null, generalDescription: { name: 'Screener' } };
    expect(computeContentHash(sections, null)).toBe(computeContentHash(reordered, null));
  });

  it('changes when a section changes', () => {
    const edited = { ...sections, generalDescription: { name: 'Screener v2' } };
    expect(computeContentHash(edited, null)).not.toBe(computeContentHash(sections, null));
  });

  it('changes when the AI BOM changes', () => {
    // The BOM is part of what the provider presents; BOM drift must not be silent.
    expect(computeContentHash(sections, { '@context': 'x' })).not.toBe(
      computeContentHash(sections, null),
    );
  });

  it('treats an absent BOM and a null BOM identically', () => {
    expect(computeContentHash(sections, undefined)).toBe(computeContentHash(sections, null));
  });

  it('ignores the BOM render timestamp', () => {
    // generatedAt is stamped fresh on every BOM regeneration. If it fed the
    // hash, two seals of identical documentation would differ, and the no-op
    // seal guard could never fire. Found by the e2e suite; the unit suites had
    // mocked the BOM generator so the hash was accidentally stable.
    const a = computeContentHash(sections, {
      '@context': 'x',
      generatedAt: '2026-07-21T10:00:00.000Z',
    });
    const b = computeContentHash(sections, {
      '@context': 'x',
      generatedAt: '2026-07-21T18:30:00.000Z',
    });
    expect(a).toBe(b);
  });

  it('still detects a substantive BOM change', () => {
    const a = computeContentHash(sections, { models: ['v1'], generatedAt: 'x' });
    const b = computeContentHash(sections, { models: ['v2'], generatedAt: 'x' });
    expect(a).not.toBe(b);
  });

  it('returns a hex sha256', () => {
    expect(computeContentHash(sections, null)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('extractSections', () => {
  it('always emits all nine Annex IV sections', () => {
    const out = extractSections({ generalDescription: { a: 1 } });
    expect(Object.keys(out).sort()).toEqual([...ANNEX_IV_SECTIONS].sort());
  });

  it('records a blank section as null rather than omitting it', () => {
    // An auditor reading a gap needs to know it was a gap, not an export omission.
    const out = extractSections({ generalDescription: { a: 1 } });
    expect(out.riskManagement).toBeNull();
  });

  it('ignores non-section fields on the document row', () => {
    const out = extractSections({
      generalDescription: { a: 1 },
      // fields that live on the document but are not Annex IV sections
      gitRepoUrl: 'https://example.invalid/repo',
    } as never);
    expect(out).not.toHaveProperty('gitRepoUrl');
  });
});

describe('emptySections', () => {
  it('lists every section with no content', () => {
    const sections = extractSections({ generalDescription: { a: 1 } });
    const empty = emptySections(sections);
    expect(empty).not.toContain('generalDescription');
    expect(empty).toContain('riskManagement');
    expect(empty).toHaveLength(8);
  });

  it('treats an empty object as empty', () => {
    const sections = extractSections({ generalDescription: {} });
    expect(emptySections(sections)).toContain('generalDescription');
  });

  it('returns nothing when all nine are populated', () => {
    const full = Object.fromEntries(ANNEX_IV_SECTIONS.map((k) => [k, { filled: true }]));
    expect(emptySections(full)).toEqual([]);
  });
});

describe('verifyIntegrity', () => {
  const sections = { generalDescription: { name: 'Screener' } };

  it('accepts an unmodified version', () => {
    const contentHash = computeContentHash(sections, null);
    const result = verifyIntegrity({ sections, aiBomJson: null, contentHash });
    expect(result.valid).toBe(true);
    expect(result.actualHash).toBe(result.expectedHash);
  });

  it('accepts a version whose keys were reordered by the database', () => {
    const contentHash = computeContentHash(
      { generalDescription: { name: 'Screener', version: '1' } },
      null,
    );
    const roundTripped = { generalDescription: { version: '1', name: 'Screener' } };
    expect(verifyIntegrity({ sections: roundTripped, aiBomJson: null, contentHash }).valid).toBe(
      true,
    );
  });

  it('rejects a version modified after sealing', () => {
    const contentHash = computeContentHash(sections, null);
    const tampered = { generalDescription: { name: 'Screener EDITED' } };
    const result = verifyIntegrity({ sections: tampered, aiBomJson: null, contentHash });
    expect(result.valid).toBe(false);
    expect(result.actualHash).not.toBe(result.expectedHash);
  });

  it('verifies a stored version whose BOM carries a render timestamp', () => {
    const bom = { '@context': 'x', generatedAt: '2026-07-21T10:00:00.000Z' };
    const contentHash = computeContentHash(sections, bom);
    expect(verifyIntegrity({ sections, aiBomJson: bom, contentHash }).valid).toBe(true);
  });

  it('rejects a version whose BOM was swapped', () => {
    const contentHash = computeContentHash(sections, { '@context': 'original' });
    const result = verifyIntegrity({
      sections,
      aiBomJson: { '@context': 'swapped' },
      contentHash,
    });
    expect(result.valid).toBe(false);
  });

  it('treats missing sections as a mismatch rather than throwing', () => {
    const contentHash = computeContentHash(sections, null);
    const result = verifyIntegrity({ sections: null, aiBomJson: null, contentHash });
    expect(result.valid).toBe(false);
  });
});
