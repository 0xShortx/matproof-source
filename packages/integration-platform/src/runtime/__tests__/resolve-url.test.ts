import { describe, expect, it } from 'bun:test';
import { resolveUrl } from '../check-context';

/**
 * Regression cover for a silent bug.
 *
 * URL resolution treats a leading slash as "root of the host", so a base URL that
 * carries a path lost it on every request. Microsoft Graph calls went to
 * graph.microsoft.com/deviceManagement instead of /v1.0/deviceManagement and
 * 404d. The check then errored, or worse, returned nothing and read as clean.
 */
describe('resolveUrl', () => {
  it('keeps the path segment of the base URL', () => {
    expect(resolveUrl('/deviceManagement/policies', 'https://graph.microsoft.com/v1.0').href).toBe(
      'https://graph.microsoft.com/v1.0/deviceManagement/policies',
    );
    expect(resolveUrl('/zones', 'https://api.cloudflare.com/client/v4').href).toBe(
      'https://api.cloudflare.com/client/v4/zones',
    );
    expect(resolveUrl('/organizations/acme/', 'https://sentry.io/api/0').href).toBe(
      'https://sentry.io/api/0/organizations/acme/',
    );
  });

  it('behaves as before for a base URL with no path', () => {
    expect(resolveUrl('/user/repos', 'https://api.github.com').href).toBe(
      'https://api.github.com/user/repos',
    );
  });

  it('tolerates a trailing slash on the base', () => {
    expect(resolveUrl('/scans', 'https://app.aikido.dev/api/public/v1/').href).toBe(
      'https://app.aikido.dev/api/public/v1/scans',
    );
    expect(resolveUrl('scans', 'https://console.jumpcloud.com/api/').href).toBe(
      'https://console.jumpcloud.com/api/scans',
    );
  });

  it('accepts a path with no leading slash', () => {
    expect(resolveUrl('projects', 'https://gitlab.com/api/v4').href).toBe(
      'https://gitlab.com/api/v4/projects',
    );
  });

  it('lets an absolute URL override the base, which Jira and GitLab rely on', () => {
    expect(
      resolveUrl('https://acme.atlassian.net/rest/api/3/project/search', 'https://api.atlassian.com')
        .href,
    ).toBe('https://acme.atlassian.net/rest/api/3/project/search');
  });

  it('preserves an existing query string on the path', () => {
    expect(resolveUrl('/projects?membership=true', 'https://gitlab.com/api/v4').href).toBe(
      'https://gitlab.com/api/v4/projects?membership=true',
    );
  });
});
