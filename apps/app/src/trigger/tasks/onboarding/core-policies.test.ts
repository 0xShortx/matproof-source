import { describe, expect, it } from 'vitest';

import { decideTailoredWrite, selectCorePolicyIds, splitCorePolicies } from './core-policies';

const named = (names: string[]) => names.map((name, i) => ({ id: `p${i}`, name }));
const pickNames = (names: string[]) => {
  const list = named(names);
  return selectCorePolicyIds(list).map((id) => list.find((p) => p.id === id)!.name);
};

describe('selectCorePolicyIds', () => {
  it('picks the five supplier questionnaire topics from the ISO 27001 set', () => {
    expect(
      pickNames([
        'Remote Access & BYOD',
        'Acceptable Use & Workstation Security',
        'Data Classification & Handling',
        'Risk Management',
        'Vendor & Third-Party Risk',
        'Information Security & Privacy Governance',
        'Access Control & Least Privilege',
        'Backup, Business Continuity & Disaster Recovery',
        'Authentication & Password',
        'Incident Response & Breach Notification',
        'Third-Party Processors (Vendors)',
      ]),
    ).toEqual([
      'Information Security & Privacy Governance',
      'Access Control & Least Privilege',
      'Incident Response & Breach Notification',
      'Backup, Business Continuity & Disaster Recovery',
      'Vendor & Third-Party Risk',
    ]);
  });

  it('maps NIS2 template names', () => {
    expect(
      pickNames([
        'NIS2 Risk Management Policy',
        'NIS2 Information Sharing Policy',
        'NIS2 Supply Chain Security Policy',
        'NIS2 Incident Response Policy',
        'NIS2 Business Continuity Policy',
        'NIS2 Access Control Policy',
        'NIS2 Information Security Policy',
      ]),
    ).toEqual([
      'NIS2 Information Security Policy',
      'NIS2 Access Control Policy',
      'NIS2 Incident Response Policy',
      'NIS2 Business Continuity Policy',
      'NIS2 Supply Chain Security Policy',
    ]);
  });

  it('maps DORA template names', () => {
    expect(
      pickNames([
        'ICT Risk Management Policy (DORA)',
        'ICT Security Policy (DORA)',
        'ICT Business Continuity Policy (DORA)',
        'ICT Incident Response Policy (DORA)',
        'Third-Party ICT Risk Management Policy (DORA)',
        'Access Control Policy (DORA)',
      ]),
    ).toEqual([
      'ICT Security Policy (DORA)',
      'Access Control Policy (DORA)',
      'ICT Incident Response Policy (DORA)',
      'ICT Business Continuity Policy (DORA)',
      'Third-Party ICT Risk Management Policy (DORA)',
    ]);
  });

  it('uses fallbacks when a topic is missing, one policy per topic', () => {
    const names = pickNames([
      'Data Protection Policy (GDPR)',
      'Data Breach Response Policy',
      'Data Processor Management Policy',
      'Privacy Notice Policy',
    ]);
    expect(names).toEqual([
      'Data Breach Response Policy',
      'Data Processor Management Policy',
      'Data Protection Policy (GDPR)',
    ]);
    expect(new Set(names).size).toBe(names.length);
  });

  it('falls back to the first policies by name when nothing matches', () => {
    expect(pickNames(['Quality Policy', 'QMS Scope', 'Quality Objectives', 'Internal Audit Procedure'])).toEqual([
      'Internal Audit Procedure',
      'QMS Scope',
      'Quality Objectives',
    ]);
  });

  it('does not depend on the input order', () => {
    const list = named(['Vendor Register Policy', 'Vendor & Third-Party Risk', 'NIS2 Access Control Policy']);
    expect(selectCorePolicyIds(list)).toEqual(selectCorePolicyIds([...list].reverse()));
  });

  it('returns nothing for an empty list and respects max', () => {
    expect(selectCorePolicyIds([])).toEqual([]);
    expect(selectCorePolicyIds(named(['NIS2 Access Control Policy', 'NIS2 Incident Response Policy']), 1)).toHaveLength(1);
  });
});

describe('splitCorePolicies', () => {
  it('puts every policy in exactly one batch', () => {
    const list = named([
      'Risk Management',
      'Access Control & Least Privilege',
      'Code of Business Conduct',
      'Incident Response & Breach Notification',
    ]);
    const { core, rest } = splitCorePolicies(list);
    expect(core.map((p) => p.name)).toEqual([
      'Access Control & Least Privilege',
      'Incident Response & Breach Notification',
    ]);
    expect(rest.map((p) => p.name)).toEqual(['Risk Management', 'Code of Business Conduct']);
  });
});

describe('decideTailoredWrite', () => {
  it('keeps the old behaviour for the Regenerate button', () => {
    expect(
      decideTailoredWrite({ source: 'manual', status: 'published', hasVersion: true, contentEqualsLatestVersion: false }),
    ).toBe('overwrite');
  });

  it('overwrites drafts during onboarding', () => {
    expect(
      decideTailoredWrite({ source: 'onboarding', status: 'draft', hasVersion: false, contentEqualsLatestVersion: false }),
    ).toBe('overwrite');
  });

  it('writes a new version when the user published the template during setup', () => {
    expect(
      decideTailoredWrite({ source: 'onboarding', status: 'published', hasVersion: true, contentEqualsLatestVersion: true }),
    ).toBe('overwriteAndVersion');
  });

  it('never overwrites user edits or policies under review', () => {
    expect(
      decideTailoredWrite({ source: 'onboarding', status: 'published', hasVersion: true, contentEqualsLatestVersion: false }),
    ).toBe('skip');
    expect(
      decideTailoredWrite({ source: 'onboarding', status: 'published', hasVersion: false, contentEqualsLatestVersion: false }),
    ).toBe('skip');
    expect(
      decideTailoredWrite({ source: 'onboarding', status: 'needs_review', hasVersion: true, contentEqualsLatestVersion: true }),
    ).toBe('skip');
  });
});
