import {
  classifyFailure,
  decideRunStatus,
  decideTaskStatus,
} from './task-check-evaluation';

describe('decideRunStatus', () => {
  it('keeps success as success', () => {
    expect(decideRunStatus({ resultStatus: 'success' })).toBe('success');
  });

  it('keeps a real finding as failed (customer-side, shown red)', () => {
    expect(decideRunStatus({ resultStatus: 'failed' })).toBe('failed');
  });

  it('holds an execution error as inconclusive (our-side, hidden)', () => {
    expect(decideRunStatus({ resultStatus: 'error' })).toBe('inconclusive');
  });
});

describe('classifyFailure', () => {
  it('is null on success', () => {
    expect(classifyFailure('success')).toBeNull();
  });

  it('maps a finding to finding', () => {
    expect(classifyFailure('failed')).toBe('finding');
  });

  it('maps a thrown error to execution_error', () => {
    expect(classifyFailure('error')).toBe('execution_error');
  });
});

describe('decideTaskStatus', () => {
  it('fails the task when there is a real failure', () => {
    expect(
      decideTaskStatus({ effectiveFailures: 1, held: 0, evaluated: true }),
    ).toBe('failed');
  });

  it('a real failure wins even if something is also held', () => {
    expect(
      decideTaskStatus({ effectiveFailures: 2, held: 1, evaluated: true }),
    ).toBe('failed');
  });

  it('leaves the task unchanged (null) while a hold is unresolved', () => {
    expect(
      decideTaskStatus({ effectiveFailures: 0, held: 1, evaluated: false }),
    ).toBeNull();
  });

  it('does NOT mark the task done while a hold is unresolved, even with passes', () => {
    // A held run must never be hidden behind a green task.
    expect(
      decideTaskStatus({ effectiveFailures: 0, held: 1, evaluated: true }),
    ).toBeNull();
  });

  it('marks the task done when everything evaluated and passed', () => {
    expect(
      decideTaskStatus({ effectiveFailures: 0, held: 0, evaluated: true }),
    ).toBe('done');
  });

  it('leaves the task unchanged when nothing was evaluated', () => {
    expect(
      decideTaskStatus({ effectiveFailures: 0, held: 0, evaluated: false }),
    ).toBeNull();
  });
});
