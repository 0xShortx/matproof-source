import { getManifest, registry } from '@matproof/integration-platform';
import { db } from '@matproof/db';
import { ensureManifestAvailable, loadDynamicManifests } from './load-dynamic-manifests';

jest.mock('@matproof/db', () => ({
  db: { dynamicIntegration: { findMany: jest.fn() } },
}));

jest.mock('@trigger.dev/sdk', () => ({
  logger: { info: jest.fn(), error: jest.fn(), warn: jest.fn() },
}));

const findMany = db.dynamicIntegration.findMany as unknown as jest.Mock;

function row(slug: string, overrides: Record<string, unknown> = {}) {
  return {
    id: `din_${slug}`,
    slug,
    name: `Dynamic ${slug}`,
    description: 'From the database',
    category: 'Security',
    logoUrl: 'https://example.test/logo.png',
    docsUrl: null,
    baseUrl: 'https://api.example.test',
    defaultHeaders: null,
    authConfig: { type: 'api_key', config: { in: 'header', name: 'Authorization' } },
    capabilities: ['checks'],
    supportsMultipleConnections: false,
    syncDefinition: null,
    deviceSyncDefinition: null,
    services: null,
    isActive: true,
    checks: [],
    ...overrides,
  };
}

function check(checkSlug: string, overrides: Record<string, unknown> = {}) {
  return {
    id: `dck_${checkSlug}`,
    integrationId: 'din_x',
    checkSlug,
    name: `Check ${checkSlug}`,
    description: 'A declarative check',
    taskMapping: null,
    defaultSeverity: 'medium',
    service: null,
    definition: { steps: [] },
    variables: [],
    isEnabled: true,
    sortOrder: 0,
    ...overrides,
  };
}

afterEach(() => {
  registry.refreshDynamic([]);
  jest.clearAllMocks();
});

describe('loadDynamicManifests', () => {
  it('puts an active DB integration into the registry', async () => {
    findMany.mockResolvedValue([row('acme-scanner', { checks: [check('mfa_enabled')] })]);

    const count = await loadDynamicManifests();

    expect(count).toBe(1);
    const manifest = getManifest('acme-scanner');
    expect(manifest?.name).toBe('Dynamic acme-scanner');
    expect(manifest?.checks?.[0]?.id).toBe('mfa_enabled');
  });

  it('asks the database only for active integrations and enabled checks', async () => {
    findMany.mockResolvedValue([]);

    await loadDynamicManifests();

    const args = findMany.mock.calls[0][0];
    expect(args.where).toEqual({ isActive: true });
    expect(args.include.checks.where).toEqual({ isEnabled: true });
  });

  it('skips a malformed row and still loads the good ones', async () => {
    findMany.mockResolvedValue([
      row('good', { checks: [check('a')] }),
      row('broken', { authConfig: null }),
    ]);

    const count = await loadDynamicManifests();

    expect(count).toBe(1);
    expect(getManifest('good')).toBeDefined();
    expect(getManifest('broken')).toBeUndefined();
  });

  it('never replaces a bundled manifest with a DB row of the same slug', async () => {
    const bundledName = getManifest('github')?.name;
    expect(bundledName).toBeDefined();

    findMany.mockResolvedValue([row('github', { name: 'Hijacked' })]);
    await loadDynamicManifests();

    expect(getManifest('github')?.name).toBe(bundledName);
  });
});

describe('ensureManifestAvailable', () => {
  it('does not hit the database for a bundled provider', async () => {
    await ensureManifestAvailable('github');

    expect(findMany).not.toHaveBeenCalled();
  });

  it('loads from the database for an unknown provider', async () => {
    findMany.mockResolvedValue([row('acme-scanner')]);

    await ensureManifestAvailable('acme-scanner');

    expect(findMany).toHaveBeenCalledTimes(1);
    expect(getManifest('acme-scanner')).toBeDefined();
  });
});
