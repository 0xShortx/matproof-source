import { decideAggregateRunStatus, decideSyncRunStatus } from './task-check-evaluation';

/**
 * The manual "run checks" button executes every check on a connection at once.
 * It used to store `findings > 0 ? failed : success`, which reported a run where
 * every check threw, or observed nothing, as a clean pass.
 */
describe('decideAggregateRunStatus', () => {
  it('is success only when every check succeeded', () => {
    expect(decideAggregateRunStatus({ statuses: ['success', 'success'] })).toBe('success');
  });

  it('holds the run when any check threw', () => {
    expect(decideAggregateRunStatus({ statuses: ['success', 'error'] })).toBe('inconclusive');
  });

  it('holds the run when any check observed nothing', () => {
    expect(decideAggregateRunStatus({ statuses: ['success', 'inconclusive'] })).toBe(
      'inconclusive',
    );
  });

  it('reports a finding even when another check in the run could not complete', () => {
    // A measured finding is a fact. Suppressing 70 real problems because one
    // check hit a permission error hides the work the customer needs to do.
    expect(decideAggregateRunStatus({ statuses: ['failed', 'error'] })).toBe('failed');
    expect(decideAggregateRunStatus({ statuses: ['failed', 'inconclusive'] })).toBe('failed');
  });

  it('still holds a finding from an unverified dynamic integration', () => {
    expect(
      decideAggregateRunStatus({ statuses: ['failed', 'inconclusive'], isDynamic: true }),
    ).toBe('inconclusive');
  });

  it('holds an all-pass run in which one check could not complete', () => {
    // No findings and an incomplete picture is not an all-clear.
    expect(decideAggregateRunStatus({ statuses: ['success', 'inconclusive'] })).toBe(
      'inconclusive',
    );
  });

  it('reports a genuine finding as failed for a code manifest', () => {
    expect(
      decideAggregateRunStatus({ statuses: ['success', 'failed'], isDynamic: false }),
    ).toBe('failed');
  });

  it('holds a finding from a dynamic integration', () => {
    expect(
      decideAggregateRunStatus({ statuses: ['success', 'failed'], isDynamic: true }),
    ).toBe('inconclusive');
  });

  it('holds a run in which nothing executed at all', () => {
    expect(decideAggregateRunStatus({ statuses: [] })).toBe('inconclusive');
  });
});

/**
 * A sync that produced nothing is the same failure as a check that observed
 * nothing. A syncDefinition reading the wrong field, or a token without
 * directory scope, returns an empty list rather than an error.
 */
describe('decideSyncRunStatus', () => {
  it('is success when people were actually found', () => {
    expect(decideSyncRunStatus({ totalFound: 12, errors: 0 })).toBe('success');
  });

  it('holds a sync that found nobody, instead of calling it a clean sync', () => {
    expect(decideSyncRunStatus({ totalFound: 0, errors: 0 })).toBe('inconclusive');
  });

  it('fails when the sync reported real errors', () => {
    expect(decideSyncRunStatus({ totalFound: 10, errors: 2 })).toBe('failed');
  });

  it('prefers the error signal over emptiness', () => {
    expect(decideSyncRunStatus({ totalFound: 0, errors: 3 })).toBe('failed');
  });
});
