import {
  getModule,
  isEntitlementActive,
  isModuleKey,
  MODULE_KEYS,
} from '@matproof/db';

describe('module catalog', () => {
  it('contains the billable modules', () => {
    expect(MODULE_KEYS).toEqual(
      expect.arrayContaining(['compliance', 'pentest', 'cloud-posture']),
    );
  });

  it('legacy modules map to a flag; table-only modules do not', () => {
    expect(getModule('pentest')?.legacyFlag).toBe('hasPentestAccess');
    // cloud-posture has graduated to table-only — no legacy boolean.
    expect(getModule('cloud-posture')?.legacyFlag).toBeUndefined();
    expect(getModule('nope')).toBeUndefined();
  });

  it('isModuleKey is a correct type guard', () => {
    expect(isModuleKey('compliance')).toBe(true);
    expect(isModuleKey('nope')).toBe(false);
  });
});

describe('isEntitlementActive', () => {
  it('null or disabled → false', () => {
    expect(isEntitlementActive(null)).toBe(false);
    expect(isEntitlementActive({ enabled: false, expiresAt: null })).toBe(false);
  });

  it('enabled with no expiry → true', () => {
    expect(isEntitlementActive({ enabled: true, expiresAt: null })).toBe(true);
  });

  it('respects trial expiry', () => {
    expect(
      isEntitlementActive({ enabled: true, expiresAt: new Date(Date.now() - 1000) }),
    ).toBe(false);
    expect(
      isEntitlementActive({ enabled: true, expiresAt: new Date(Date.now() + 60_000) }),
    ).toBe(true);
  });
});
