import type { TaskStatus } from '@matproof/db';
import {
  isTaskStatusProtectedFromAutomation,
  shouldMarkTaskDoneAfterBrowserRun,
  shouldMarkTaskFailedAfterBrowserRun,
} from './run-browser-automation';

const ALL_STATUSES: TaskStatus[] = [
  'todo',
  'in_progress',
  'in_review',
  'done',
  'not_relevant',
  'failed',
];

describe('isTaskStatusProtectedFromAutomation', () => {
  it('protects not_relevant', () => {
    expect(isTaskStatusProtectedFromAutomation('not_relevant')).toBe(true);
  });

  it.each(ALL_STATUSES.filter((s) => s !== 'not_relevant'))(
    'does not protect %s',
    (status) => {
      expect(isTaskStatusProtectedFromAutomation(status)).toBe(false);
    },
  );

  it('treats a missing task as unprotected so callers fall through their own null check', () => {
    expect(isTaskStatusProtectedFromAutomation(null)).toBe(false);
    expect(isTaskStatusProtectedFromAutomation(undefined)).toBe(false);
  });
});

describe('shouldMarkTaskDoneAfterBrowserRun', () => {
  // The regression this guard exists for: a customer scopes a task out, then a
  // scheduled automation captures a screenshot and silently marks it done —
  // destroying the scoping decision and putting a false claim in the audit
  // export.
  it('leaves a not_relevant task alone after a successful capture', () => {
    expect(shouldMarkTaskDoneAfterBrowserRun('not_relevant')).toBe(false);
  });

  it.each<TaskStatus>(['todo', 'in_progress', 'in_review', 'failed'])(
    'promotes %s to done',
    (status) => {
      expect(shouldMarkTaskDoneAfterBrowserRun(status)).toBe(true);
    },
  );

  it('skips a task that is already done', () => {
    expect(shouldMarkTaskDoneAfterBrowserRun('done')).toBe(false);
  });
});

describe('shouldMarkTaskFailedAfterBrowserRun', () => {
  it('leaves a not_relevant task alone after a reauth failure', () => {
    expect(shouldMarkTaskFailedAfterBrowserRun('not_relevant')).toBe(false);
  });

  it.each<TaskStatus>(['todo', 'in_progress', 'in_review', 'done', 'failed'])(
    'fails %s on a reauth error',
    (status) => {
      expect(shouldMarkTaskFailedAfterBrowserRun(status)).toBe(true);
    },
  );
});
