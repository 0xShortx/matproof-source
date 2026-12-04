import { describe, expect, test } from 'bun:test';
import { resolveAiRouting, STANDARD_ROUTING } from './ai-routing';

function fakeDb(opts: {
  aiProvider?: 'standard' | 'mistral' | null;
  entitlement?: { enabled: boolean; expiresAt: Date | null } | null;
  throwOnOrg?: boolean;
}) {
  return {
    organization: {
      findUnique: async () => {
        if (opts.throwOnOrg) throw new Error('db down');
        return opts.aiProvider === undefined ? null : { aiProvider: opts.aiProvider };
      },
    },
    entitlement: { findUnique: async () => opts.entitlement ?? null },
    $transaction: async () => {
      throw new Error('not used');
    },
  } as any;
}

describe('resolveAiRouting', () => {
  test('default org → standard, not confidential', async () => {
    expect(await resolveAiRouting(fakeDb({ aiProvider: 'standard' }), 'org_1')).toEqual({
      confidential: false,
      provider: 'standard',
    });
  });
  test('org that chose Mistral', async () => {
    expect(await resolveAiRouting(fakeDb({ aiProvider: 'mistral' }), 'org_1')).toEqual({
      confidential: false,
      provider: 'mistral',
    });
  });
  test('confidential entitlement is reported alongside the provider (ai package makes it win)', async () => {
    const r = await resolveAiRouting(
      fakeDb({ aiProvider: 'mistral', entitlement: { enabled: true, expiresAt: null } }),
      'org_1',
    );
    expect(r).toEqual({ confidential: true, provider: 'mistral' });
  });
  test('expired entitlement is not confidential', async () => {
    const r = await resolveAiRouting(
      fakeDb({
        aiProvider: 'standard',
        entitlement: { enabled: true, expiresAt: new Date(Date.now() - 1000) },
      }),
      'org_1',
    );
    expect(r.confidential).toBe(false);
  });
  test('unknown org → standard (no row is not a choice)', async () => {
    expect(await resolveAiRouting(fakeDb({}), 'org_missing')).toEqual(STANDARD_ROUTING);
  });
  test('database failure throws (fail closed, never "standard by accident")', async () => {
    await expect(resolveAiRouting(fakeDb({ throwOnOrg: true }), 'org_1')).rejects.toThrow(
      'db down',
    );
  });
});
