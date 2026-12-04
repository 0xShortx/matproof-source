import { trustTogglesForFrameworkNames, noTrustToggleOn } from '@matproof/utils/trust-frameworks';
import { buildPublicFrameworks } from './public-portal-info';

describe('buildPublicFrameworks', () => {
  it('shows exactly the switched-on frameworks with their status', () => {
    expect(
      buildPublicFrameworks({ iso27001: true, iso27001_status: 'compliant', gdpr: false, nis2: true }),
    ).toEqual([
      { key: 'iso_27001', label: 'ISO 27001', enabled: true, status: 'compliant' },
      { key: 'nis2', label: 'NIS2', enabled: true, status: 'started' },
    ]);
  });

  it('shows nothing when every switch is off (owner choice is respected)', () => {
    expect(buildPublicFrameworks({ gdpr_status: 'in_progress' })).toEqual([]);
  });

  it('ignores unknown status values', () => {
    expect(buildPublicFrameworks({ dora: true, dora_status: 'hidden' })).toEqual([
      { key: 'dora', label: 'DORA', enabled: true, status: 'started' },
    ]);
  });
});

describe('trust framework mapping', () => {
  it('maps framework names to switch fields in display order', () => {
    expect(
      trustTogglesForFrameworkNames(['GDPR', 'NIS 2', 'NIS2 (Germany / BSIG)', 'ISO 27001', 'BSI Grundschutz++']),
    ).toEqual(['iso27001', 'nis2', 'gdpr']);
  });

  it('detects a never-configured portal', () => {
    expect(noTrustToggleOn({})).toBe(true);
    expect(noTrustToggleOn({ hipaa: true })).toBe(false);
  });
});
