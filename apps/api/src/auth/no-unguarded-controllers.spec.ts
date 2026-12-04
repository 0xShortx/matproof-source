import { readFileSync } from 'node:fs';
import { readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

/**
 * Fails when a controller is neither guarded nor explicitly marked public.
 *
 * This exists because a new controller in this codebase **defaults to open**:
 * the only globally-registered guard is ThrottlerGuard (app.module.ts), which
 * rate-limits but does not authenticate. Nothing else complains, so an omitted
 * `@UseGuards(HybridAuthGuard, PermissionGuard)` ships silently.
 *
 * That is not hypothetical. This fork branched before upstream's RBAC v1
 * (be119ab2c, #2092), which added guards to 47 controllers in one commit, so
 * guards were re-added here by hand — and eight controllers were missed,
 * including `integrations/oauth-apps`, whose POST wrote OAuth client
 * credentials for any organizationId named in the request body, unauthenticated.
 *
 * The rule: every controller must declare its intent. Either it is guarded, or
 * it carries `@Public()` with a comment saying what authenticates it instead
 * (a signature, an internal token, an unguessable link token, or nothing
 * because it is genuinely open).
 */

const SRC_ROOT = resolve(__dirname, '..');

/**
 * Controllers that legitimately have neither. Keep this list tiny and justified
 * — anything added here is a decision to leave a route unauthenticated.
 */
const ALLOWLIST: Record<string, string> = {
  'app.controller.ts': 'Root liveness route; exposes no organization data.',
  'health/health.controller.ts': 'Deployment health probe, called by Kamal.',
  'health/up.controller.ts': 'Deployment health probe, called by Kamal.',
};

/**
 * True when `@Public()` applies to the whole controller rather than one route.
 *
 * Class-level decorators sit at column 0, above `@Controller(`; route-level ones
 * are indented inside the class body. The distinction matters: class-level means
 * every route is open, route-level means one endpoint opted out and almost
 * always carries its own auth instead.
 */
function isClassLevelPublic(source: string): boolean {
  const controllerAt = source.search(/^@Controller\(/m);
  if (controllerAt === -1) return false;
  return /^@Public\(\)/m.test(source.slice(0, controllerAt));
}

/**
 * Controllers allowed to take an explicit organizationId.
 *
 * Service-to-service callers hold INTERNAL_API_TOKEN and act on behalf of an
 * org that no user session identifies, so there is no authenticated context to
 * derive the tenant from. Changing these would break the background jobs that
 * call them. Anything added here must be behind InternalTokenGuard.
 */
const ORG_FROM_REQUEST_ALLOWED: Record<string, string> = {
  'tasks/internal-task-notification.controller.ts':
    'InternalTokenGuard; called by Trigger.dev tasks with no user context.',
  'vendors/internal-vendor-automation.controller.ts':
    'InternalTokenGuard; called by Trigger.dev tasks with no user context.',
  'device-agent/device-agent.controller.ts':
    'GET /status is @SkipOrgCheck by design — the agent asks before an org is ' +
    'active. It is scoped by @UserId() from the session, and the service always ' +
    'filters on `member: { userId }`, using organizationId only to narrow the ' +
    "caller's own devices. Verified in device-agent-auth.service.ts.",
};

/**
 * Known gaps: still take the tenant from the request, not yet fixed.
 *
 * Deliberately a separate list from ORG_FROM_REQUEST_ALLOWED. Entries there are
 * decisions; entries here are debt. Nothing may be added to this list — it only
 * shrinks.
 *
 * trust-portal serves both authenticated admin routes and the public
 * token-gated portal, and some of its DTOs may legitimately carry an org
 * because the caller is the portal rather than a user. Each of the seven sites
 * needs its handler read before it is changed; guessing would either break a
 * customer-facing flow or leave the hole open. Upstream has the same pattern
 * here (10 sites) and has not fixed it, so there is no reference to copy.
 */
const ORG_FROM_REQUEST_KNOWN_GAPS: Record<string, string> = {
  // Empty, and it should stay that way. trust-portal was the last entry: its
  // seven handlers were tenant-safe via a manual assertOrganizationAccess()
  // check, which worked but relied on every future route remembering to call
  // it. They now take @OrganizationId(), so naming another tenant is not
  // expressible rather than merely rejected.
};

function findControllers(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist') continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...findControllers(full));
    } else if (
      entry.endsWith('.controller.ts') &&
      !entry.endsWith('.spec.ts')
    ) {
      out.push(full);
    }
  }
  return out;
}

describe('every controller declares its authentication intent', () => {
  const controllers = findControllers(SRC_ROOT);

  it('finds controllers to check (guards against a broken glob silently passing)', () => {
    expect(controllers.length).toBeGreaterThan(20);
  });

  it.each(controllers.map((f) => [relative(SRC_ROOT, f), f] as const))(
    '%s is guarded or explicitly @Public',
    (rel, full) => {
      if (ALLOWLIST[rel]) return;

      const source = readFileSync(full, 'utf8');
      const publicOptOut = source.includes('@Public()');

      expect(hasAuthenticatingGuard(source) || publicOptOut).toBe(true);
    },
  );

  it.each(
    controllers
      .map((f) => [relative(SRC_ROOT, f), f] as const)
      .filter(([rel, full]) => {
        if (ALLOWLIST[rel]) return false;
        return isClassLevelPublic(readFileSync(full, 'utf8'));
      }),
  )('%s explains why the whole controller is public', (_rel, full) => {
    const source = readFileSync(full, 'utf8');
    // Only class-level @Public() needs prose here. A route-level @Public()
    // inside an otherwise-guarded controller is a narrow, visible decision on
    // one endpoint — and those routes carry their own auth (an internal secret,
    // a webhook signature, a one-shot code). A class-level one means every
    // route is open, which is the case that needs justifying.
    expect(/\*\/\s*@Public\(\)/.test(source)).toBe(true);
  });

  it.each(
    controllers
      .map((f) => [relative(SRC_ROOT, f), f] as const)
      .filter(([rel, full]) => {
        if (ORG_FROM_REQUEST_ALLOWED[rel]) return false;
        if (ORG_FROM_REQUEST_KNOWN_GAPS[rel]) return false;
        return readFileSync(full, 'utf8').includes('HybridAuthGuard');
      }),
  )(
    '%s: takes the tenant from the auth context, not the request',
    (_rel, full) => {
      expect(requestSourcedOrgSites(readFileSync(full, 'utf8'))).toEqual([]);
    },
  );

  // The gap list may only shrink. If a controller is fixed, its entry must go —
  // otherwise the list quietly becomes a permanent exemption. (`it.each` on an
  // empty array is a Jest error, so the empty case is asserted directly.)
  const knownGaps = Object.entries(ORG_FROM_REQUEST_KNOWN_GAPS);
  if (knownGaps.length === 0) {
    it('has no known tenant-scoping gaps left', () => {
      expect(knownGaps).toEqual([]);
    });
  } else {
    it.each(knownGaps)(
      '%s: still an open gap (delete this entry once fixed)',
      (rel) => {
        const source = readFileSync(join(SRC_ROOT, rel), 'utf8');
        expect(requestSourcedOrgSites(source).length).toBeGreaterThan(0);
      },
    );
  }

  it('every org-from-request exemption has one of the two valid reasons', () => {
    // There are exactly two: a service-to-service caller with no user context
    // (InternalTokenGuard), or a route that deliberately runs before an org is
    // active and scopes on the user instead (@SkipOrgCheck). Anything else
    // taking the tenant from the request is a hole, not an exemption.
    for (const rel of Object.keys(ORG_FROM_REQUEST_ALLOWED)) {
      const source = readFileSync(join(SRC_ROOT, rel), 'utf8');
      const reason =
        source.includes('InternalTokenGuard') ||
        source.includes('@SkipOrgCheck');
      expect(reason).toBe(true);
    }
  });

  it('allowlist entries all still exist (stops it rotting into a blanket exemption)', () => {
    const present = new Set(controllers.map((f) => relative(SRC_ROOT, f)));
    for (const entry of Object.keys(ALLOWLIST)) {
      expect(present.has(entry)).toBe(true);
    }
  });

  /**
   * Guarding a controller whose module does not import AuthModule compiles and
   * unit-tests clean, then kills the app at boot:
   *
   *   Nest can't resolve dependencies of the HybridAuthGuard (?, ConfigService,
   *   Reflector). Is ApiKeyService available in EvidenceTemplatesModule context?
   *
   * Jest never builds the DI graph, so nothing catches it before the container
   * fails its health check and the deploy rolls back. This did happen — adding
   * the guards in this commit broke the staging API on the first attempt.
   */
  it.each(
    controllers
      .map((f) => [relative(SRC_ROOT, f), f] as const)
      // Only HybridAuthGuard injects ApiKeyService. PlatformAdminGuard and
      // InternalTokenGuard resolve their own dependencies, so controllers using
      // those are fine without AuthModule — several already ship that way.
      .filter(([, full]) =>
        readFileSync(full, 'utf8').includes('HybridAuthGuard'),
      ),
  )('%s: its module imports AuthModule', (rel, full) => {
    const className = classNameOf(readFileSync(full, 'utf8'));
    expect(className).toBeTruthy();

    const owningModule = findModuleDeclaring(className!);
    expect(owningModule).toBeTruthy();

    // Must be in the @Module({ imports: [...] }) array, not merely imported at
    // the top of the file — a leftover `import { AuthModule }` line satisfies a
    // naive substring check while Nest still fails to resolve the guard.
    expect(moduleImports(readFileSync(owningModule!, 'utf8'))).toContain(
      'AuthModule',
    );
  });
});

/**
 * Guards that actually establish who is calling.
 *
 * The distinction is load-bearing. `connections.controller.ts` carried
 * `@UseGuards(PlanLimitGuard)` — a billing-quota check — and was reachable with
 * no credentials on production while passing an earlier version of this test
 * that only looked for the presence of `@UseGuards`. `PermissionGuard` is in the
 * same category: it authorizes against a context that HybridAuthGuard has to
 * populate first, so on its own it guards nothing.
 */
const AUTHENTICATING_GUARDS = [
  'HybridAuthGuard',
  'InternalTokenGuard',
  'PlatformAdminGuard',
];

function isAuthGuardBlock(block: string): boolean {
  return AUTHENTICATING_GUARDS.some((g) => block.includes(g));
}

/**
 * A class-level `@UseGuards(...)`: any column-0 decorator above the class
 * declaration. Note it may sit either side of `@Controller(...)` — both
 * orderings occur in this codebase — so the boundary is `export class`, not
 * the `@Controller` line.
 */
function hasClassLevelAuthGuard(source: string): boolean {
  const classAt = source.search(/^export class /m);
  if (classAt === -1) return false;
  const head = source.slice(0, classAt);
  const blocks: string[] = head.match(/^@UseGuards\([\s\S]*?\)/gm) ?? [];
  return blocks.some(isAuthGuardBlock);
}

/**
 * Every route handler must be covered.
 *
 * Checking that an auth guard appears *somewhere* in the file is not enough:
 * connections.controller carried `@UseGuards(PlanLimitGuard)` on its create
 * route only, and when that was upgraded in place it authenticated exactly one
 * of twelve routes while the file-level check went green. Staging still answered
 * an anonymous GET with 200.
 *
 * So: either the class is guarded (covers everything), or each individual route
 * carries its own auth guard or its own `@Public()`.
 */
function everyRouteCovered(source: string): boolean {
  if (hasClassLevelAuthGuard(source)) return true;

  // Split on route decorators, keeping the decorator block that precedes each.
  const routes = [
    ...source.matchAll(
      /((?:^[ \t]*@[A-Za-z]+\([^\n]*\)[ \t]*\n)*)[ \t]*@(Get|Post|Put|Patch|Delete|Head|All)\(/gm,
    ),
  ];
  if (routes.length === 0) return false;

  return routes.every((m) => {
    // Decorators can sit either side of the HTTP verb, so inspect the whole
    // contiguous decorator run around it.
    const start = Math.max(0, m.index! - 400);
    const window = source.slice(start, m.index! + 400);
    return isAuthGuardBlock(window) || window.includes('@Public()');
  });
}

function hasAuthenticatingGuard(source: string): boolean {
  return everyRouteCovered(source);
}

/** Module names listed in the `@Module({ imports: [...] })` array. */
function moduleImports(source: string): string[] {
  const m = source.match(/imports:\s*\[([^\]]*)\]/s);
  if (!m) return [];
  return m[1]
    .split(',')
    .map((x) => x.trim().replace(/\.forRoot.*$/, ''))
    .filter(Boolean);
}

/**
 * Handlers that read `organizationId` out of the request instead of the
 * authenticated context.
 *
 * A guard establishes *that* you are someone; it does not establish *which org*
 * you may act for. Taking the tenant from `@Query`/`@Body` lets any
 * authenticated caller name whose data to touch — proven on staging, where a
 * key belonging to org A returned org B's row even when the header said A.
 *
 * `@OrganizationId()` resolves it from the API key's org, or the session's
 * active org validated against `X-Organization-Id`.
 */
function requestSourcedOrgSites(source: string): string[] {
  const found: string[] = [];

  // Named param: @Query('organizationId') / @Body('organizationId')
  for (const m of source.matchAll(/@(?:Query|Body)\('organizationId'\)/g)) {
    found.push(`line ${source.slice(0, m.index).split('\n').length}`);
  }

  // Whole-object DTO whose field the handler then destructures. This is the
  // shape that survived the first sweep, because it never mentions
  // 'organizationId' at the decorator.
  for (const m of source.matchAll(/@(?:Query|Body)\(\)\s*(\w+)\s*:\s*(\w+)/g)) {
    const variable = m[1];
    const body = source.slice(m.index, m.index + 700);
    const reads = new RegExp(
      `\\b${variable}\\.organizationId\\b|\\{[^}]*\\borganizationId\\b[^}]*\\}\\s*=\\s*${variable}\\b`,
    );
    if (reads.test(body)) {
      found.push(
        `line ${source.slice(0, m.index).split('\n').length} (${m[2]})`,
      );
    }
  }
  return found;
}

function classNameOf(source: string): string | null {
  const m = source.match(/export class (\w+Controller)\b/);
  return m ? m[1] : null;
}

/** The module whose `controllers: [...]` array lists this controller. */
function findModuleDeclaring(controllerClass: string): string | null {
  for (const file of findModules(SRC_ROOT)) {
    const s = readFileSync(file, 'utf8');
    const block = s.match(/controllers:\s*\[([^\]]*)\]/s);
    if (!block) continue;
    const listed = block[1].split(',').map((x) => x.trim());
    if (listed.includes(controllerClass)) return file;
  }
  return null;
}

function findModules(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist') continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...findModules(full));
    else if (entry.endsWith('.module.ts')) out.push(full);
  }
  return out;
}
