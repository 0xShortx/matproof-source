import { afterEach, describe, expect, it } from 'bun:test';
import { findingsRequireReview, registry } from '../index';
import type { IntegrationManifest } from '../../types';

/**
 * A DB-authored integration could never report a finding to a customer: every
 * one was held, permanently, with no way to say "this definition has been
 * checked". That made the whole dynamic platform incapable of delivering a
 * compliance result. The verified flag is the missing step.
 */
function dynamic(id: string, verified?: boolean): IntegrationManifest {
  return {
    id,
    name: id,
    description: 'authored',
    category: 'Security',
    logoUrl: 'https://example.test/logo.png',
    isActive: true,
    verified,
    auth: { type: 'api_key', config: { in: 'header', name: 'Authorization' } },
    capabilities: ['checks'],
    checks: [],
  } as unknown as IntegrationManifest;
}

afterEach(() => registry.refreshDynamic([]));

describe('findingsRequireReview', () => {
  it('trusts a code manifest, which was reviewed in a pull request', () => {
    expect(findingsRequireReview('github')).toBe(false);
  });

  it('holds an authored integration nobody has verified', () => {
    registry.refreshDynamic([dynamic('acme-scanner')]);

    expect(findingsRequireReview('acme-scanner')).toBe(true);
  });

  it('trusts an authored integration once it is verified', () => {
    registry.refreshDynamic([dynamic('acme-scanner', true)]);

    expect(findingsRequireReview('acme-scanner')).toBe(false);
  });

  it('holds again when verification is withdrawn', () => {
    registry.refreshDynamic([dynamic('acme-scanner', true)]);
    expect(findingsRequireReview('acme-scanner')).toBe(false);

    registry.refreshDynamic([dynamic('acme-scanner', false)]);
    expect(findingsRequireReview('acme-scanner')).toBe(true);
  });

  it('holds a provider it has never heard of, rather than trusting it', () => {
    // A finding we cannot attribute to a reviewed definition is not one we show.
    expect(findingsRequireReview('never-registered')).toBe(true);
  });

  it('does not let a verified flag on a DB row override a code manifest', () => {
    registry.refreshDynamic([dynamic('github', true)]);

    expect(registry.isCodeManifest('github')).toBe(true);
    expect(findingsRequireReview('github')).toBe(false);
  });
});
