import { describe, expect, it } from 'vitest';
import {
  type ChecklistInput,
  computeChecklist,
  identityProviderLabel,
  reachedMilestone,
  summarizeCheckRuns,
} from './checklist';

const noChecks = { passing: 0, failing: 0, fixed: 0, firstFailing: null };

function input(overrides: Partial<ChecklistInput> = {}): ChecklistInput {
  return {
    organizationId: 'org_1',
    identityProvider: 'google-workspace',
    activeConnectionSlugs: [],
    checks: noChecks,
    publishedPolicyCount: 0,
    trustPortalPublished: false,
    answeredQuestionnaireCount: 0,
    activeMemberCount: 1,
    pendingInvitationCount: 0,
    ...overrides,
  };
}

const done = (c: ReturnType<typeof computeChecklist>) =>
  Object.fromEntries(c.steps.map((s) => [s.id, s.done]));

describe('computeChecklist', () => {
  it('starts at 0 of 5 for a fresh trial', () => {
    const c = computeChecklist(input());
    expect(c.completed).toBe(0);
    expect(c.total).toBe(5);
    expect(c.allDone).toBe(false);
    expect(reachedMilestone(c)).toBe(false);
  });

  it('orders the steps for the no-integration path', () => {
    const c = computeChecklist(input());
    expect(c.steps.map((s) => s.id)).toEqual([
      'policies',
      'trustPortal',
      'questionnaire',
      'identity',
      'invite',
    ]);
    expect(c.steps.find((s) => s.id === 'identity')!.optional).toBe(true);
    expect(c.steps.filter((s) => s.optional)).toHaveLength(1);
  });

  const step = (c: ReturnType<typeof computeChecklist>, id: string) =>
    c.steps.find((s) => s.id === id)!;

  it('links the identity step to the provider chosen in onboarding', () => {
    const google = step(computeChecklist(input()), 'identity');
    expect(google.href).toBe('/org_1/integrations?q=Google%20Workspace');
    expect(google.values).toEqual({ provider: 'Google Workspace' });

    const ms = step(computeChecklist(input({ identityProvider: 'microsoft-365' })), 'identity');
    expect(ms.href).toBe('/org_1/integrations?q=Microsoft%20365');

    const other = step(computeChecklist(input({ identityProvider: 'other' })), 'identity');
    expect(other.href).toBe('/org_1/integrations');
    expect(other.values).toEqual({ provider: '' });
  });

  it('counts any identity provider connection, not only the chosen one', () => {
    expect(done(computeChecklist(input({ activeConnectionSlugs: ['okta'] }))).identity).toBe(true);
  });

  it('does not count a non-identity connection as the identity step', () => {
    expect(done(computeChecklist(input({ activeConnectionSlugs: ['github'] }))).identity).toBe(false);
  });

  it('needs 3 published policies and caps the counter at 3', () => {
    expect(done(computeChecklist(input({ publishedPolicyCount: 2 }))).policies).toBe(false);
    const c = computeChecklist(input({ publishedPolicyCount: 40 }));
    expect(done(c).policies).toBe(true);
    expect(step(c, 'policies').values).toEqual({ published: 3, target: 3 });
    expect(step(c, 'policies').href).toBe('/org_1/policies');
  });

  it('marks the trust portal step done only when the portal is published', () => {
    expect(done(computeChecklist(input())).trustPortal).toBe(false);
    const c = computeChecklist(input({ trustPortalPublished: true }));
    expect(done(c).trustPortal).toBe(true);
    expect(step(c, 'trustPortal').href).toBe('/org_1/trust?tab=portal-settings');
  });

  it('marks the questionnaire step done only with at least 1 answered questionnaire', () => {
    expect(done(computeChecklist(input())).questionnaire).toBe(false);
    const c = computeChecklist(input({ answeredQuestionnaireCount: 1 }));
    expect(done(c).questionnaire).toBe(true);
    expect(step(c, 'questionnaire').href).toBe('/org_1/questionnaire');
  });

  it('counts a pending invitation or a second member as "invite 1 colleague"', () => {
    expect(done(computeChecklist(input({ pendingInvitationCount: 1 }))).invite).toBe(true);
    expect(done(computeChecklist(input({ activeMemberCount: 2 }))).invite).toBe(true);
  });

  it('reaches the 3 of 5 milestone without any integration', () => {
    const three = computeChecklist(
      input({ publishedPolicyCount: 3, trustPortalPublished: true, answeredQuestionnaireCount: 1 }),
    );
    expect(three.completed).toBe(3);
    expect(reachedMilestone(three)).toBe(true);

    const all = computeChecklist(
      input({
        activeConnectionSlugs: ['google-workspace'],
        publishedPolicyCount: 3,
        trustPortalPublished: true,
        answeredQuestionnaireCount: 2,
        activeMemberCount: 2,
      }),
    );
    expect(all.allDone).toBe(true);
    expect(all.summary).toContain('5/5');
  });

  it('is all done without the optional identity step', () => {
    const c = computeChecklist(
      input({
        publishedPolicyCount: 3,
        trustPortalPublished: true,
        answeredQuestionnaireCount: 1,
        activeMemberCount: 2,
      }),
    );
    expect(c.completed).toBe(4);
    expect(c.allDone).toBe(true);
  });

  it('keeps the check numbers in the summary for the AI chat', () => {
    const c = computeChecklist(
      input({
        activeConnectionSlugs: ['google-workspace'],
        checks: {
          passing: 1,
          failing: 2,
          fixed: 0,
          firstFailing: { checkName: 'MFA', connectionId: 'icn_1', taskId: 'tsk_9' },
        },
      }),
    );
    expect(c.summary).toContain('1 pass, 2 fail, 0 fixed');
    expect(c.summary).toContain('"MFA"');
    expect(c.summary).toContain('Trust portal: not published.');
    expect(c.summary).toContain('Questionnaires with answers: 0.');
  });
});

describe('summarizeCheckRuns', () => {
  const base = {
    connectionId: 'icn_1',
    checkId: 'mfa',
    checkName: 'MFA',
    passedCount: 1,
  };

  it('detects a fix from a failed run followed by a passing run', () => {
    const s = summarizeCheckRuns([
      { ...base, status: 'success', failedCount: 0, createdAt: new Date('2026-10-02') },
      { ...base, status: 'failed', failedCount: 3, createdAt: new Date('2026-10-01') },
    ]);
    expect(s).toMatchObject({ passing: 1, failing: 0, fixed: 1 });
  });

  it('ignores inconclusive runs (our own execution errors)', () => {
    const s = summarizeCheckRuns([{ ...base, status: 'inconclusive', failedCount: 2, createdAt: new Date() }]);
    expect(s.failing).toBe(0);
  });
});

describe('identityProviderLabel', () => {
  it('falls back to Google Workspace when there is no answer', () => {
    expect(identityProviderLabel(null).name).toBe('Google Workspace');
  });
});
