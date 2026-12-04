import { beforeEach, describe, expect, it, vi } from 'vitest';

const findUnique = vi.fn();
vi.mock('server-only', () => ({}));
vi.mock('@/env.mjs', () => ({ env: {} }));
vi.mock('@matproof/kv', () => ({ client: { incr: vi.fn(), expire: vi.fn() } }));
vi.mock('@db/server', () => ({ db: { organization: { findUnique: (...a: unknown[]) => findUnique(...a) } } }));

import {
  DEMO_AI_MESSAGE_CAP,
  DEMO_BLOCKED_ACTIONS,
  DemoBlockedError,
  assertDemoActionAllowed,
  assertNotDemoOrganization,
  consumeDemoAiMessage,
  isDemoBlockedError,
} from './demo-guard';

describe('demo-guard', () => {
  beforeEach(() => findUnique.mockReset());

  it('blocks deny-listed actions for demo orgs', async () => {
    findUnique.mockResolvedValue({ isDemo: true });
    await expect(assertDemoActionAllowed('invite-member', 'org_demo_1')).rejects.toBeInstanceOf(DemoBlockedError);
    await expect(assertDemoActionAllowed('createApiKey', 'org_demo_1')).rejects.toBeInstanceOf(DemoBlockedError);
    await expect(assertDemoActionAllowed('delete-organization', 'org_demo_1')).rejects.toBeInstanceOf(DemoBlockedError);
  });

  it('allows ordinary editing in demo orgs', async () => {
    findUnique.mockResolvedValue({ isDemo: true });
    await expect(assertDemoActionAllowed('update-task', 'org_demo_2')).resolves.toBeUndefined();
    await expect(assertDemoActionAllowed('create-risk', 'org_demo_2')).resolves.toBeUndefined();
  });

  it('never blocks real orgs', async () => {
    findUnique.mockResolvedValue({ isDemo: false });
    await expect(assertDemoActionAllowed('invite-member', 'org_real_1')).resolves.toBeUndefined();
    await expect(assertNotDemoOrganization('org_real_1')).resolves.toBeUndefined();
  });

  it('covers invites, API keys, integrations, exports and deletion', () => {
    for (const name of [
      'invite-member', 'invite-employee', 'createApiKey', 'delete-organization', 'request-closure',
      'connect-cloud', 'delete-integration-connection', 'build-audit-export-xlsx', 'trust-portal-switch',
    ]) {
      expect(DEMO_BLOCKED_ACTIONS.has(name)).toBe(true);
    }
  });

  it('recognises the error by code', () => {
    expect(isDemoBlockedError(new DemoBlockedError())).toBe(true);
    expect(isDemoBlockedError({ code: 'DEMO_BLOCKED' })).toBe(true);
    expect(isDemoBlockedError(new Error('x'))).toBe(false);
  });

  it('caps AI messages per sandbox (in-memory fallback)', async () => {
    for (let i = 0; i < DEMO_AI_MESSAGE_CAP; i++) {
      expect(await consumeDemoAiMessage('org_ai')).toBe(true);
    }
    expect(await consumeDemoAiMessage('org_ai')).toBe(false);
    expect(await consumeDemoAiMessage('org_other')).toBe(true);
  });
});
