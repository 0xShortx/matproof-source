import { renderSealedVersionPdf } from './version-pdf';
import { extractSections } from './version-sealer';

const HASH = 'a'.repeat(64);

const system = {
  name: 'Hiring Screener',
  provider: 'Acme AI',
  version: '2.1.0',
  riskCategory: 'high_risk',
  annexIiiCategory: 'employment_workers',
};

const version = (overrides: Record<string, unknown> = {}) => ({
  versionNumber: 3,
  versionLabel: 'pre-notified-body submission',
  reason: 'Substantial modification: base model upgraded',
  contentHash: HASH,
  sealedAt: new Date('2026-07-21T12:00:00.000Z'),
  sections: extractSections({
    generalDescription: { systemName: 'Hiring Screener', provider: 'Acme AI' },
    detailedDescription: {
      architecture: 'transformer',
      trainingDataSources: ['internal-ats', 'public-onet'],
    },
  }),
  aiBomJson: null,
  ...overrides,
});

/** jsPDF emits text into the PDF stream; good enough to assert content presence. */
function pdfText(buffer: ArrayBuffer): string {
  return Buffer.from(buffer).toString('latin1');
}

describe('renderSealedVersionPdf', () => {
  it('produces a valid PDF', () => {
    const bytes = renderSealedVersionPdf({ system, version: version() });
    expect(bytes.byteLength).toBeGreaterThan(1000);
    expect(pdfText(bytes).startsWith('%PDF-')).toBe(true);
  });

  it('prints the content hash so the paper ties back to the sealed record', () => {
    const text = pdfText(renderSealedVersionPdf({ system, version: version() }));
    // jsPDF may wrap the hash across lines; assert a distinctive run of it.
    expect(text).toContain('a'.repeat(20));
    expect(text).toMatch(/SHA-256/);
  });

  it('states the regulation and the system identity', () => {
    const text = pdfText(renderSealedVersionPdf({ system, version: version() }));
    expect(text).toContain('Hiring Screener');
    expect(text).toContain('Acme AI');
    expect(text).toMatch(/2024\/1689/);
  });

  it('carries the version number, label and reason', () => {
    const text = pdfText(renderSealedVersionPdf({ system, version: version() }));
    expect(text).toContain('pre-notified-body submission');
    expect(text).toContain('Substantial modification');
  });

  it('renders section content that was present', () => {
    const text = pdfText(renderSealedVersionPdf({ system, version: version() }));
    expect(text).toContain('transformer');
    expect(text).toContain('internal-ats');
  });

  it('states empty sections explicitly rather than omitting them', () => {
    // A silently omitted section reads as an export artefact; a stated gap is
    // information the reader needs.
    const text = pdfText(renderSealedVersionPdf({ system, version: version() }));
    expect(text).toMatch(/No content recorded for this section/);
  });

  it('renders all nine Annex IV section headings', () => {
    const text = pdfText(renderSealedVersionPdf({ system, version: version() }));
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      expect(text).toContain(`${n}.`);
    }
    expect(text).toMatch(/Article 9/);
  });

  it('handles a completely empty technical file without throwing', () => {
    const bytes = renderSealedVersionPdf({
      system,
      version: version({ sections: extractSections({}) }),
    });
    expect(pdfText(bytes).startsWith('%PDF-')).toBe(true);
  });

  it('accepts an ISO string for sealedAt as well as a Date', () => {
    const bytes = renderSealedVersionPdf({
      system,
      version: version({ sealedAt: '2026-07-21T12:00:00.000Z' }),
    });
    expect(pdfText(bytes)).toContain('2026-07-21');
  });

  it('tolerates missing optional system fields', () => {
    const bytes = renderSealedVersionPdf({
      system: { name: 'Bare System' },
      version: version(),
    });
    expect(pdfText(bytes)).toContain('Bare System');
  });

  it('renders deeply nested section content', () => {
    const bytes = renderSealedVersionPdf({
      system,
      version: version({
        sections: extractSections({
          riskManagement: {
            identifiedRisks: [
              { description: 'Selection bias', mitigationMeasures: ['Reweighting'] },
            ],
          },
        }),
      }),
    });
    const text = pdfText(bytes);
    expect(text).toContain('Selection bias');
    expect(text).toContain('Reweighting');
  });

  it('paginates long content and footers every page', () => {
    const long = Array.from({ length: 120 }, (_, i) => `Finding number ${i} with detail.`);
    const bytes = renderSealedVersionPdf({
      system,
      version: version({
        sections: extractSections({ changesMade: { changeLog: long } }),
      }),
    });
    const text = pdfText(bytes);
    // More than the two pages a short file produces.
    expect((text.match(/\/Type \/Page[^s]/g) ?? []).length).toBeGreaterThan(2);
    expect(text).toMatch(/Annex IV technical documentation/);
  });
});
