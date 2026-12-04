/**
 * Unit tests for the Scaleway IAM scanner.
 *
 * Pattern: build a stub ScalewayClient whose listAll() returns fixture arrays
 * based on the requested API path, then assert the scanner emits the expected
 * findings for each positive + negative case.
 */

import { Logger } from '@nestjs/common';
import type { ScalewayProject } from '@matproof/integration-platform';
import { scanIam } from './iam.scanner';
import type { ScanContext } from '../common';

type ListAllFn = <T>(path: string, params: Record<string, unknown>, dataKey: string) => Promise<T[]>;

interface Fixtures {
  users?: unknown[];
  api_keys?: unknown[];
  applications?: unknown[];
  policies?: unknown[];
}

function buildContext(fixtures: Fixtures): ScanContext {
  const listAll: ListAllFn = async (path, _params, dataKey) => {
    if (path.includes('/users')) return (fixtures.users ?? []) as never;
    if (path.includes('/api-keys')) return (fixtures.api_keys ?? []) as never;
    if (path.includes('/applications')) return (fixtures.applications ?? []) as never;
    if (path.includes('/policies')) return (fixtures.policies ?? []) as never;
    return [];
  };
  const client = { listAll } as unknown as ScanContext['client'];
  const project: ScalewayProject = {
    id: 'p-1',
    name: 'Matproof',
    organization_id: 'org-1',
    description: '',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
  return {
    client,
    organizationId: 'org-1',
    projects: [project],
    regions: ['fr-par'],
    logger: new Logger('iam-scanner-test'),
  };
}

const daysAgoIso = (days: number): string =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

describe('IAM scanner', () => {
  describe('iam_user_mfa', () => {
    it('passes users with MFA enabled', async () => {
      const findings = await scanIam(
        buildContext({
          users: [{ id: 'u1', email: 'a@b.com', mfa: true, type: 'member', status: 'activated' }],
        }),
      );
      const f = findings.find(
        (f) => (f.evidence as { checkId: string }).checkId === 'iam_user_mfa',
      );
      expect(f?.passed).toBe(true);
    });

    it('fails users without MFA', async () => {
      const findings = await scanIam(
        buildContext({
          users: [{ id: 'u1', email: 'a@b.com', mfa: false, type: 'member', status: 'activated' }],
        }),
      );
      const f = findings.find(
        (f) => (f.evidence as { checkId: string }).checkId === 'iam_user_mfa',
      );
      expect(f?.passed).toBe(false);
      expect(f?.severity).toBe('high');
      expect(f?.remediation).toMatch(/2FA/i);
    });

    it('skips pending-invitation users', async () => {
      const findings = await scanIam(
        buildContext({
          users: [{ id: 'u1', email: 'a@b.com', mfa: false, status: 'pending_invitation' }],
        }),
      );
      const mfaFindings = findings.filter(
        (f) => (f.evidence as { checkId: string }).checkId === 'iam_user_mfa',
      );
      expect(mfaFindings).toHaveLength(0);
    });
  });

  describe('iam_api_key_rotation', () => {
    it('passes keys younger than 90 days', async () => {
      const findings = await scanIam(
        buildContext({
          api_keys: [{ access_key: 'K1', created_at: daysAgoIso(30) }],
        }),
      );
      const f = findings.find(
        (f) => (f.evidence as { checkId: string }).checkId === 'iam_api_key_rotation',
      );
      expect(f?.passed).toBe(true);
    });

    it('fails keys older than 90 days', async () => {
      const findings = await scanIam(
        buildContext({
          api_keys: [{ access_key: 'K1', created_at: daysAgoIso(120) }],
        }),
      );
      const f = findings.find(
        (f) => (f.evidence as { checkId: string }).checkId === 'iam_api_key_rotation',
      );
      expect(f?.passed).toBe(false);
      expect(f?.severity).toBe('medium');
    });
  });

  describe('iam_overprivileged_humans', () => {
    it('fails humans with org-wide OrganizationManager', async () => {
      const findings = await scanIam(
        buildContext({
          users: [{ id: 'u1', email: 'a@b.com', type: 'member', status: 'activated' }],
          policies: [
            {
              id: 'pol1',
              name: 'Admin',
              user_id: 'u1',
              rules: [
                {
                  organization_id: 'org-1',
                  project_ids: null,
                  permission_set_names: ['OrganizationManager'],
                },
              ],
            },
          ],
        }),
      );
      const f = findings.find(
        (f) =>
          (f.evidence as { checkId: string }).checkId === 'iam_overprivileged_humans' &&
          !f.passed,
      );
      expect(f).toBeDefined();
      expect(f?.severity).toBe('high');
    });

    it('passes humans with project-scoped policies', async () => {
      const findings = await scanIam(
        buildContext({
          users: [{ id: 'u1', email: 'a@b.com', type: 'member', status: 'activated' }],
          policies: [
            {
              id: 'pol1',
              name: 'ProjectRole',
              user_id: 'u1',
              rules: [
                {
                  organization_id: 'org-1',
                  project_ids: ['proj-a'],
                  permission_set_names: ['OrganizationManager'],
                },
              ],
            },
          ],
        }),
      );
      const f = findings.find(
        (f) => (f.evidence as { checkId: string }).checkId === 'iam_overprivileged_humans',
      );
      expect(f?.passed).toBe(true);
    });
  });

  describe('iam_orphan_service_accounts', () => {
    it('flags apps with no tags, no keys, and stale updated_at', async () => {
      const findings = await scanIam(
        buildContext({
          applications: [
            {
              id: 'app1',
              name: 'orphan',
              created_at: daysAgoIso(60),
              updated_at: daysAgoIso(60),
              nb_api_keys: 0,
              tags: [],
              organization_id: 'org-1',
            },
          ],
        }),
      );
      const f = findings.find(
        (f) => (f.evidence as { checkId: string }).checkId === 'iam_orphan_service_accounts',
      );
      expect(f?.passed).toBe(false);
    });

    it('passes apps that have at least one ownership signal', async () => {
      const findings = await scanIam(
        buildContext({
          applications: [
            {
              id: 'app1',
              name: 'tagged',
              created_at: daysAgoIso(60),
              updated_at: daysAgoIso(60),
              nb_api_keys: 0,
              tags: ['owner:platform-team'],
              organization_id: 'org-1',
            },
          ],
        }),
      );
      const f = findings.find(
        (f) => (f.evidence as { checkId: string }).checkId === 'iam_orphan_service_accounts',
      );
      expect(f?.passed).toBe(true);
    });
  });

  describe('iam_guest_policies_scoped', () => {
    it('fails guests with org-wide policies', async () => {
      const findings = await scanIam(
        buildContext({
          users: [{ id: 'g1', email: 'guest@ext.com', type: 'guest', status: 'activated' }],
          policies: [
            {
              id: 'pol1',
              name: 'GuestAdmin',
              user_id: 'g1',
              rules: [{ organization_id: 'org-1', project_ids: null }],
            },
          ],
        }),
      );
      const f = findings.find(
        (f) =>
          (f.evidence as { checkId: string }).checkId === 'iam_guest_policies_scoped' &&
          !f.passed,
      );
      expect(f).toBeDefined();
      expect(f?.severity).toBe('medium');
    });

    it('passes guests with project-scoped policies', async () => {
      const findings = await scanIam(
        buildContext({
          users: [{ id: 'g1', email: 'guest@ext.com', type: 'guest', status: 'activated' }],
          policies: [
            {
              id: 'pol1',
              name: 'GuestProject',
              user_id: 'g1',
              rules: [{ organization_id: 'org-1', project_ids: ['proj-a'] }],
            },
          ],
        }),
      );
      const f = findings.find(
        (f) => (f.evidence as { checkId: string }).checkId === 'iam_guest_policies_scoped',
      );
      expect(f?.passed).toBe(true);
    });
  });
});
