import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * A customer must be able to see what their own integration found.
 *
 * Run history was exposed only on the platform-admin dynamic-integrations
 * controller, so a connection could produce 70 findings and show the customer
 * none of them. This asserts the org-scoped route exists and is tenant-checked
 * like every other connection route.
 */
describe('connection results endpoint', () => {
  const source = fs.readFileSync(
    path.join(__dirname, 'checks.controller.ts'),
    'utf8',
  );

  it('exposes results for a connection', () => {
    expect(source).toContain("@Get('connections/:connectionId/results')");
  });

  it('requires only read permission', () => {
    const chunk = source.split("@Get('connections/:connectionId/results')")[1] ?? '';
    // Cut at the handler, not at a character count. A 200-character window
    // broke the moment an @ApiOperation block was added above the decorator.
    const decorators = chunk.split('async getConnectionResults')[0] ?? '';
    expect(decorators).toContain("@RequirePermission('integration', 'read')");
  });

  it('checks the caller owns the connection', () => {
    const chunk = source.split("@Get('connections/:connectionId/results')")[1] ?? '';
    const handler = chunk.slice(0, 1600);
    expect(handler).toContain('@OrganizationId()');
    expect(handler).toContain('connection.organizationId !== organizationId');
  });

  it('returns the most recent completed run', () => {
    const chunk = source.split("@Get('connections/:connectionId/results')")[1] ?? '';
    const handler = chunk.slice(0, 1600);
    expect(handler).toContain('completedAt: { not: null }');
    expect(handler).toContain("orderBy: { completedAt: 'desc' }");
  });

  it('orders findings before passing results', () => {
    const chunk = source.split("@Get('connections/:connectionId/results')")[1] ?? '';
    expect(chunk.slice(0, 1600)).toContain("{ passed: 'asc' }");
  });
});
