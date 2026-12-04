import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * A check run against 36 Cloudflare zones takes about 50 seconds and a customer
 * with 200 zones would exceed every browser and proxy timeout. The synchronous
 * endpoint reported failure for work that had actually succeeded, so the run is
 * now queued on Trigger.dev and the caller polls for results.
 */
describe('async check runs', () => {
  const controller = fs.readFileSync(
    path.join(__dirname, 'checks.controller.ts'),
    'utf8',
  );
  const task = fs.readFileSync(
    path.join(__dirname, '../../trigger/integration-platform/run-connection-checks.ts'),
    'utf8',
  );

  it('queues the existing Trigger task rather than a new code path', () => {
    expect(controller).toContain("tasks.trigger('run-connection-checks'");
  });

  it('checks ownership before queueing anything', () => {
    const handler = controller.split("@Post('connections/:connectionId/run')")[1] ?? '';
    const beforeQueue = handler.split('tasks.trigger')[0] ?? '';
    expect(beforeQueue).toContain('connection.organizationId !== organizationId');
  });

  it('keeps the synchronous path for callers that want to block', () => {
    expect(controller).toContain('if (body?.async)');
  });

  it('returns the task run id so a caller can correlate it', () => {
    expect(controller).toContain('taskRunId: handle.id');
  });

  // This task was orphaned: nothing enqueued it, so it never received the
  // fix that stopped a run of errored checks being stored as success.
  it('classifies the run with the shared rule, not by counting findings', () => {
    expect(task).toContain('decideAggregateRunStatus');
    expect(task).not.toContain("status: totalFindings > 0 ? 'failed' : 'success'");
  });

  it('holds findings from an unverified dynamic integration', () => {
    expect(task).toContain('findingsRequireReview(providerSlug)');
  });
});
