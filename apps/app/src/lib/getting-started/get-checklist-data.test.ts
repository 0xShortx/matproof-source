import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const questionnaireCount = vi.fn();

vi.mock('@db/server', () => ({
  db: {
    organization: { findUnique: vi.fn().mockResolvedValue({ identityProvider: null }) },
    integrationConnection: { findMany: vi.fn().mockResolvedValue([]) },
    integrationCheckRun: { findMany: vi.fn().mockResolvedValue([]) },
    policy: { count: vi.fn().mockResolvedValue(5) },
    trust: { findUnique: vi.fn().mockResolvedValue(null) },
    questionnaire: { count: (...args: unknown[]) => questionnaireCount(...args) },
    member: { count: vi.fn().mockResolvedValue(1) },
    invitation: { count: vi.fn().mockResolvedValue(0) },
  },
}));

import { getChecklist } from './get-checklist-data';

describe('getChecklist questionnaire step', () => {
  beforeEach(() => questionnaireCount.mockReset());

  it('counts only questionnaires with answers (the empty sample does not count)', async () => {
    questionnaireCount.mockResolvedValue(0);
    const c = await getChecklist('org_sample_only');
    expect(questionnaireCount).toHaveBeenCalledWith({
      where: { organizationId: 'org_sample_only', answeredQuestions: { gt: 0 } },
    });
    expect(c.steps.find((s) => s.id === 'questionnaire')?.done).toBe(false);
  });

  it('marks the step done once a questionnaire has answers', async () => {
    questionnaireCount.mockResolvedValue(1);
    const c = await getChecklist('org_answered');
    expect(c.steps.find((s) => s.id === 'questionnaire')?.done).toBe(true);
  });
});
