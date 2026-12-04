import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
// NOTE: permissions-definitions.ts is NOT imported. It re-exports from
// @matproof/auth, which is published as raw TypeScript outside this project's
// jest rootDir, so importing it anywhere in this suite drags in an untransformed
// ESM module. Both lists are read from source instead.

/**
 * Guards against ORPHANED PERMISSIONS — a resource used in
 * `@RequirePermission(...)` that no built-in role grants.
 *
 * PermissionGuard resolves a user's effective permissions from their roles and
 * denies anything absent. So a resource no role grants is not "open by
 * default", it is CLOSED TO EVERYONE: every endpoint returns 403 to every
 * non-platform-admin, forever, silently.
 *
 * That is what happened to Cloud Security Posture. `cloud-security` appeared in
 * the decorator's type union and across the controllers, but in no role and not
 * in VALID_RESOURCES. A customer on a billable BETA module could not reach a
 * single endpoint — and nobody noticed, because the nav item is hidden unless
 * the entitlement is set, so hardly anyone ever got as far as the 403.
 *
 * Reading the code did not reveal it; running the resolver did. Hence a test.
 *
 * The role map is PARSED from packages/auth rather than imported: that package
 * is published as raw TypeScript (main -> src/permissions.ts) and sits outside
 * this project's jest rootDir, so importing it would need a transform config
 * change affecting every suite. A regex probe is weaker, so the first two tests
 * verify the probe itself before anything trusts what it reports missing.
 */

const AUTH_PERMISSIONS_FILE = join(
  __dirname,
  '../../../../packages/auth/src/permissions.ts',
);
const VALID_RESOURCES_FILE = join(__dirname, 'permissions-definitions.ts');

/** Resource keys declared in VALID_RESOURCES, read from source. */
function collectValidResources(): Set<string> {
  const src = readFileSync(VALID_RESOURCES_FILE, 'utf8');
  const block = src.slice(
    src.indexOf('VALID_RESOURCES'),
    src.indexOf('} as const;', src.indexOf('VALID_RESOURCES')),
  );
  const out = new Set<string>();
  for (const m of block.matchAll(/^\s{2}'?([a-zA-Z][\w-]*)'?:\s*\[/gm)) out.add(m[1]);
  return out;
}

/** Resources deliberately reachable only by a scoped API key or platform admin. */
const SERVICE_TOKEN_ONLY = new Set([
  // POST /v1/internal/email/send — service-to-service. No human role should be
  // able to send arbitrary email from the platform.
  'email',
]);

function collectRequiredResources(dir: string, found = new Set<string>()): Set<string> {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist') continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      collectRequiredResources(path, found);
      continue;
    }
    if (!path.endsWith('.ts') || path.endsWith('.spec.ts')) continue;
    for (const m of readFileSync(path, 'utf8').matchAll(
      /@RequirePermission\(\s*'([^']+)'/g,
    )) {
      found.add(m[1]);
    }
  }
  return found;
}

/** Every resource key granted by any `ac.newRole({...})` block. */
function collectGrantedResources(): Set<string> {
  const src = readFileSync(AUTH_PERMISSIONS_FILE, 'utf8');
  const granted = new Set<string>();
  // Matches `resource: [...]` and `'quoted-resource': [...]` inside role blocks.
  for (const m of src.matchAll(/^\s{2}'?([a-zA-Z][\w-]*)'?:\s*\[/gm)) {
    granted.add(m[1]);
  }
  return granted;
}

describe('permission orphans', () => {
  const required = collectRequiredResources(join(__dirname, '..'));
  const granted = collectGrantedResources();
  const declared = collectValidResources();

  it('probe check: finds the resources controllers actually require', () => {
    // Verify the instrument before trusting what it reports absent.
    expect(required.size).toBeGreaterThan(10);
    expect(required.has('control')).toBe(true);
    expect(required.has('finding')).toBe(true);
    expect(required.has('cloud-security')).toBe(true);
  });

  it('probe check: finds the resources roles actually grant', () => {
    expect(granted.size).toBeGreaterThan(10);
    expect(granted.has('control')).toBe(true);
    expect(granted.has('pentest')).toBe(true);
  });

  it('grants every required resource to at least one built-in role', () => {
    const orphaned = [...required]
      .filter((r) => !granted.has(r) && !SERVICE_TOKEN_ONLY.has(r))
      .sort();

    expect(orphaned).toEqual([]);
  });

  it('probe check: finds the declared VALID_RESOURCES', () => {
    expect(declared.size).toBeGreaterThan(10);
    expect(declared.has('control')).toBe(true);
  });

  it('declares every required resource in VALID_RESOURCES', () => {
    const missing = [...required]
      .filter((r) => !declared.has(r) && !SERVICE_TOKEN_ONLY.has(r))
      .sort();

    expect(missing).toEqual([]);
  });

  it('keeps cloud-security granted — the specific regression', () => {
    const src = readFileSync(AUTH_PERMISSIONS_FILE, 'utf8');
    // Owner/admin get full control, auditor read-only: auditors attest to
    // findings, they do not connect cloud accounts or launch scans.
    expect(src).toContain("'cloud-security': ['create', 'read', 'update', 'delete']");
    expect(src).toContain("'cloud-security': ['read']");
  });
});
