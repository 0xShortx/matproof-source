import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * When a check goes wrong, somebody has to be able to find out why.
 *
 * IntegrationCheckRun has stored full execution logs the whole time — every
 * path the interpreter called, every item it skipped, every warning — and
 * nothing exposed them. A held run showed "execution_error" and an error
 * message, which says something broke but not what.
 */
describe('run diagnostics', () => {
  const controller = fs.readFileSync(
    path.join(__dirname, 'checks.controller.ts'),
    'utf8',
  );

  it('returns the run log with the results', () => {
    const handler = controller.split("@Get('connections/:connectionId/results')")[1] ?? '';
    expect(handler.slice(0, 2000)).toContain('logs:');
  });

  it('caps the log so a large tenant cannot blow up the response', () => {
    const handler = controller.split("@Get('connections/:connectionId/results')")[1] ?? '';
    expect(handler.slice(0, 2000)).toMatch(/slice\(-\d+\)/);
  });

  it('is still behind the ownership check', () => {
    const handler = controller.split("@Get('connections/:connectionId/results')")[1] ?? '';
    expect(handler.slice(0, 2000)).toContain('connection.organizationId !== organizationId');
  });
});
