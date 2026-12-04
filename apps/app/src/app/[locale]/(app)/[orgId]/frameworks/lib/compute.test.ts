import { describe, expect, it } from 'vitest';
import { computeFrameworkStats } from './compute';

// Minimal shapes: computeFrameworkStats only reads ids, statuses and links.
const framework = (policies: { id: string; status: string }[], controlIds = ['c1']) =>
  ({ controls: controlIds.map((id) => ({ id, policies })) }) as any;
const task = (id: string, status: string, controlId = 'c1') =>
  ({ id, status, controls: [{ id: controlId }] }) as any;

describe('computeFrameworkStats complianceScore', () => {
  it('is 0 when no policy is published and there are no tasks (was 50)', () => {
    const fw = framework([{ id: 'p1', status: 'draft' }, { id: 'p2', status: 'draft' }]);
    expect(computeFrameworkStats(fw, []).complianceScore).toBe(0);
  });

  it('uses only policies when there are no tasks', () => {
    const fw = framework([{ id: 'p1', status: 'published' }, { id: 'p2', status: 'draft' }]);
    expect(computeFrameworkStats(fw, []).complianceScore).toBe(50);
  });

  it('averages policies and tasks when both exist', () => {
    const fw = framework([{ id: 'p1', status: 'published' }]);
    const tasks = [task('t1', 'done'), task('t2', 'todo')];
    expect(computeFrameworkStats(fw, tasks).complianceScore).toBe(75);
  });

  it('is 0 for an empty framework', () => {
    expect(computeFrameworkStats(framework([], []), []).complianceScore).toBe(0);
  });
});
