import { classifyFailure, decideRunStatus } from './task-check-evaluation';

/**
 * Two rules protect the customer from our own mistakes.
 *
 * A check that observed nothing is our problem, not theirs, so it is held rather
 * than shown as either green or red.
 *
 * A finding from a dynamic integration is held too. Its definition was authored
 * into a database row, not reviewed in a pull request, so a finding is as likely
 * to be a mistake in the DSL as a real problem in the customer's tenant. Turning
 * a compliance task red on our authoring error is the failure this prevents.
 */
describe('decideRunStatus', () => {
  describe('code manifests', () => {
    it('passes success through', () => {
      expect(decideRunStatus({ resultStatus: 'success', isDynamic: false })).toBe('success');
    });

    it('shows a real finding as failed', () => {
      expect(decideRunStatus({ resultStatus: 'failed', isDynamic: false })).toBe('failed');
    });

    it('holds a thrown check', () => {
      expect(decideRunStatus({ resultStatus: 'error', isDynamic: false })).toBe('inconclusive');
    });

    it('holds a check that observed nothing', () => {
      expect(decideRunStatus({ resultStatus: 'inconclusive', isDynamic: false })).toBe(
        'inconclusive',
      );
    });
  });

  describe('dynamic integrations', () => {
    it('still passes success through', () => {
      expect(decideRunStatus({ resultStatus: 'success', isDynamic: true })).toBe('success');
    });

    it('holds a finding instead of failing the customer on our DSL', () => {
      expect(decideRunStatus({ resultStatus: 'failed', isDynamic: true })).toBe('inconclusive');
    });

    it('holds an error', () => {
      expect(decideRunStatus({ resultStatus: 'error', isDynamic: true })).toBe('inconclusive');
    });

    it('holds an empty observation', () => {
      expect(decideRunStatus({ resultStatus: 'inconclusive', isDynamic: true })).toBe(
        'inconclusive',
      );
    });
  });

  it('defaults to a hold when isDynamic is not supplied and the status is not success', () => {
    // Omitting the flag must never be the reason a customer sees a false red.
    expect(decideRunStatus({ resultStatus: 'error' })).toBe('inconclusive');
    expect(decideRunStatus({ resultStatus: 'inconclusive' })).toBe('inconclusive');
  });

  it('holds an unknown future status rather than guessing', () => {
    expect(
      decideRunStatus({ resultStatus: 'something-new' as never, isDynamic: false }),
    ).toBe('inconclusive');
  });
});

describe('classifyFailure', () => {
  it('treats an empty observation as our execution problem', () => {
    expect(classifyFailure('inconclusive')).toBe('execution_error');
  });

  it('keeps the existing classifications', () => {
    expect(classifyFailure('error')).toBe('execution_error');
    expect(classifyFailure('failed')).toBe('finding');
    expect(classifyFailure('success')).toBeNull();
  });
});
