import { z } from 'zod';
import {
  SECTION_ORDER,
  SECTION_BRIEFS,
  sectionEnvelope,
  summarise,
  type SectionOutcome,
} from './annex-iv-sections';

describe('Annex IV section specs', () => {
  it('covers all nine sections in Annex order', () => {
    expect(SECTION_ORDER).toHaveLength(9);
    expect(SECTION_ORDER[0]).toBe('generalDescription');
    expect(SECTION_ORDER[8]).toBe('postMarketMonitoring');
  });

  it('has a brief for every section', () => {
    for (const key of SECTION_ORDER) {
      expect(SECTION_BRIEFS[key]).toBeTruthy();
      // Each brief must name its Annex indent, or the model has no anchor.
      expect(SECTION_BRIEFS[key]).toMatch(/^§\d/);
    }
  });

  it('anchors each brief to the right indent number', () => {
    SECTION_ORDER.forEach((key, i) => {
      expect(SECTION_BRIEFS[key].startsWith(`§${i + 1} `)).toBe(true);
    });
  });
});

describe('sectionEnvelope', () => {
  it('wraps content with confidence and citations', () => {
    const schema = sectionEnvelope(z.object({ a: z.string() }));
    const parsed = schema.parse({
      content: { a: 'x' },
      confidence: 0.6,
      citations: [{ article: 'Art. 11', relevance: 'technical documentation' }],
    });
    expect(parsed.content).toEqual({ a: 'x' });
    expect(parsed.confidence).toBe(0.6);
  });

  it('rejects a confidence outside 0..1', () => {
    const schema = sectionEnvelope(z.object({ a: z.string() }));
    expect(() =>
      schema.parse({ content: { a: 'x' }, confidence: 1.4, citations: [] }),
    ).toThrow();
  });
});

describe('summarise', () => {
  const ok = (key: string, confidence: number): SectionOutcome => ({
    key: key as never,
    ok: true,
    content: {},
    confidence,
    citations: [{ article: `Art. ${key}`, relevance: 'x' }],
  });
  const bad = (key: string, error = 'timeout'): SectionOutcome => ({
    key: key as never,
    ok: false,
    error,
  });

  it('separates succeeded from failed sections', () => {
    const s = summarise([ok('generalDescription', 0.7), bad('riskManagement')]);
    expect(s.succeededKeys).toEqual(['generalDescription']);
    expect(s.failedKeys).toEqual(['riskManagement']);
  });

  it('takes the MINIMUM confidence, not the mean', () => {
    // A document is only as trustworthy as its weakest section; averaging
    // would hide the very section a reviewer should look at.
    const s = summarise([
      ok('generalDescription', 0.9),
      ok('riskManagement', 0.4),
      ok('changesMade', 0.8),
    ]);
    expect(s.confidence).toBe(0.4);
  });

  it('reports zero confidence when nothing succeeded', () => {
    const s = summarise([bad('generalDescription'), bad('riskManagement')]);
    expect(s.confidence).toBe(0);
    expect(s.succeededKeys).toEqual([]);
  });

  it('collects citations only from sections that landed', () => {
    const s = summarise([ok('generalDescription', 0.7), bad('riskManagement')]);
    expect(s.citations).toHaveLength(1);
    expect(s.citations[0].article).toBe('Art. generalDescription');
  });

  it('ignores a missing confidence rather than treating it as zero', () => {
    const s = summarise([
      { key: 'generalDescription' as never, ok: true, content: {} },
      ok('riskManagement', 0.6),
    ]);
    expect(s.confidence).toBe(0.6);
  });
});
