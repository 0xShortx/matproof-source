import { FOUNDATION_MODELS, matchFoundationModel } from './foundation-models';

describe('matchFoundationModel — Mistral profiles', () => {
  it('matches the display name discovery writes for a base model', () => {
    const m = matchFoundationModel('Mistral AI', 'Mistral Medium 3.5');
    expect(m?.name).toBe('Mistral Medium 3.5');
    // Modified-MIT weights → open_source, not API-only third_party.
    expect(m?.providerType).toBe('open_source');
    expect(m?.gpaiClassification.isGpai).toBe(true);
  });

  it('prefers the longer name: "Mistral Large 3" over "Mistral Large"', () => {
    expect(matchFoundationModel('Mistral AI', 'Mistral Large 3')?.name).toBe(
      'Mistral Large 3',
    );
    expect(matchFoundationModel('Mistral AI', 'Mistral Large')?.name).toBe(
      'Mistral Large',
    );
  });

  it('OCR is not a general-purpose model', () => {
    const m = matchFoundationModel('Mistral AI', 'Mistral OCR');
    expect(m?.gpaiClassification.isGpai).toBe(false);
  });

  it('returns null for an unknown id instead of guessing from the family', () => {
    expect(matchFoundationModel('Mistral AI', 'mistral-embed')).toBeNull();
  });

  it('never asserts systemic risk for a Mistral model: no provider figure is published', () => {
    const mistral = FOUNDATION_MODELS.filter(
      (m) => m.provider === 'Mistral AI',
    );
    expect(mistral.length).toBeGreaterThanOrEqual(7);
    for (const m of mistral) {
      expect(m.gpaiClassification.hasSystemicRisk).toBeNull();
      expect(m.gpaiClassification.estimatedFlops).toBeNull();
    }
  });
});

describe('systemic-risk claims are only ever published figures', () => {
  it('every hasSystemicRisk: true carries a provider-published FLOP figure', () => {
    const asserted = FOUNDATION_MODELS.filter(
      (m) => m.gpaiClassification.hasSystemicRisk === true,
    );
    // Meta published Llama 3.1 405B's compute (Llama 3 paper, 2024). Nobody else has.
    expect(asserted.map((m) => m.name)).toEqual(['Llama 3.1 405B']);
    for (const m of asserted) {
      expect(m.gpaiClassification.estimatedFlops).not.toBeNull();
    }
  });
});
