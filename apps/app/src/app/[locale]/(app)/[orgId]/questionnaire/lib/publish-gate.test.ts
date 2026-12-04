import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@db/server', () => ({ db: {} }));

import { computePublishGate, ONBOARDING_JOB_MAX_MS } from './publish-gate';

const now = Date.parse('2026-11-21T12:00:00Z');
const base = {
  isOwner: true,
  draftCount: 39,
  triggerJobId: 'run_1',
  triggerJobCompleted: false,
  corePoliciesReady: false,
  orgCreatedAt: new Date(now - 60_000),
  now,
};

describe('computePublishGate', () => {
  it('waits while the job runs and the core policies are not tailored', () => {
    expect(computePublishGate(base)).toBe('generating');
  });

  it('unlocks core-only publishing as soon as the core policies are tailored', () => {
    expect(computePublishGate({ ...base, corePoliciesReady: true })).toBe('readyCore');
  });

  it('unlocks when the job is complete', () => {
    expect(computePublishGate({ ...base, triggerJobCompleted: true })).toBe('ready');
  });

  it('no longer blocks on a job older than the max duration', () => {
    expect(
      computePublishGate({ ...base, orgCreatedAt: new Date(now - ONBOARDING_JOB_MAX_MS - 1) }),
    ).toBe('ready');
  });

  it('keeps the owner and draft rules of publish-all', () => {
    expect(computePublishGate({ ...base, corePoliciesReady: true, isOwner: false })).toBe(
      'notOwner',
    );
    expect(computePublishGate({ ...base, corePoliciesReady: true, draftCount: 0 })).toBe(
      'noDrafts',
    );
  });
});
