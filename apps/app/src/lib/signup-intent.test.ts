import { describe, expect, it } from 'vitest';
import { isFrameworkSlug, matchFrameworkSlug } from './signup-intent';

const frameworks = [
  { id: 'frm_iso', name: 'ISO 27001' },
  { id: 'frm_nis2', name: 'NIS2' },
  { id: 'frm_dora', name: 'DORA' },
  { id: 'frm_ai', name: 'EU AI Act' },
];

describe('matchFrameworkSlug', () => {
  it('maps landing slugs to frameworks by name', () => {
    expect(matchFrameworkSlug('iso-27001', frameworks)?.id).toBe('frm_iso');
    expect(matchFrameworkSlug('nis2', frameworks)?.id).toBe('frm_nis2');
    expect(matchFrameworkSlug('dora', frameworks)?.id).toBe('frm_dora');
    expect(matchFrameworkSlug('eu-ai-act', frameworks)?.id).toBe('frm_ai');
  });

  it('returns undefined for unknown slugs', () => {
    expect(matchFrameworkSlug('multi', frameworks)).toBeUndefined();
    expect(matchFrameworkSlug('pentest', frameworks)).toBeUndefined();
  });
});

describe('isFrameworkSlug', () => {
  it('rejects anything that is not a short slug', () => {
    expect(isFrameworkSlug('dora')).toBe(true);
    expect(isFrameworkSlug('x; path=/')).toBe(false);
    expect(isFrameworkSlug('<script>')).toBe(false);
  });
});
