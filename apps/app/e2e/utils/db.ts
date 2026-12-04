import { Client } from 'pg';

/**
 * Direct database access for tests that need a row the UI cannot create
 * cheaply — a control, for instance, which otherwise costs a full
 * framework onboarding.
 *
 * The URL is resolved and guarded the same way playwright.config.ts does
 * it. `apps/app/.env` points at the production Prisma Accelerate
 * endpoint, so "whatever DATABASE_URL happens to be" is not safe here.
 */
function testDatabaseUrl(): string {
  const url =
    process.env.E2E_DATABASE_URL ??
    'postgresql://postgres:postgres@localhost:5432/matproof_e2e_test';

  const host = url
    .replace(/^[a-z+]+:\/\//, '')
    .replace(/^[^@]*@/, '')
    .split(/[:/?]/)[0];

  if (host !== 'localhost' && host !== '127.0.0.1') {
    throw new Error(`Refusing to seed test data into "${host}". Use a local database.`);
  }
  return url;
}

async function withClient<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: testDatabaseUrl() });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

/**
 * Insert a control for an organization and return its id. The id column
 * defaults to generate_prefixed_cuid('ctl'), so the database supplies it.
 */
export async function seedControl(organizationId: string, name = 'E2E Control'): Promise<string> {
  return withClient(async (client) => {
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO "Control" ("name", "description", "organizationId")
       VALUES ($1, $2, $3)
       RETURNING "id"`,
      [name, 'Seeded by the end-to-end suite.', organizationId],
    );
    return rows[0].id;
  });
}

/**
 * Open the app for a freshly created organization.
 *
 * test-login leaves three gates closed, and each one redirects away
 * from whatever page a test asked for:
 *
 *   hasAccess            false → /upgrade   (layout.tsx:195)
 *   trialEndsAt          null  → /upgrade   (layout.tsx:234)
 *   onboardingCompleted  false → /onboarding ([locale]/page.tsx:87)
 *
 * Opening all three is what makes an org navigable. Anything less and
 * the assertions run against a redirect target, not the page.
 */
export async function grantTrial(
  organizationId: string,
  options: { completeOnboarding?: boolean } = {},
): Promise<void> {
  const { completeOnboarding = true } = options;

  await withClient(async (client) => {
    // Leaving onboardingCompleted false keeps the gate in
    // [orgId]/layout.tsx armed, which is the point of the gate spec.
    await client.query(
      `UPDATE "Organization"
          SET "hasAccess" = true,
              "trialEndsAt" = NOW() + INTERVAL '14 days',
              "onboardingCompleted" = $2
        WHERE "id" = $1`,
      [organizationId, completeOnboarding],
    );

    // test-login calls better-auth's setActiveOrganization and logs
    // "Failed to set active organization (continuing anyway)" when it
    // does not take. The session then has no active org, and any page
    // that scopes its query by it — getControl, for one — finds nothing
    // and calls redirect('/'). Next turns that into a client-side
    // redirect after the shell has flushed, so the response is 200 and
    // the browser still ends up on '/', which itself 404s. Setting the
    // column directly removes the race.
    await client.query(
      `UPDATE "Session"
          SET "activeOrganizationId" = $1
        WHERE "userId" IN (
          SELECT "userId" FROM "Member" WHERE "organizationId" = $1
        )`,
      [organizationId],
    );
  });
}

/**
 * Map one requirement onto a control.
 *
 * The Link Evidence sheet only renders its requirement picker when the
 * control has at least one mapping (LinkEvidenceSheet.tsx:152). That
 * picker is where the empty-string SelectItem used to throw, so without
 * a mapping the regression test cannot reach the bug it is named after.
 *
 * Builds the whole chain: framework -> requirement -> framework
 * instance -> mapping.
 */
export async function seedRequirementMapping(
  organizationId: string,
  controlId: string,
): Promise<void> {
  await withClient(async (client) => {
    const framework = await client.query<{ id: string }>(
      `INSERT INTO "FrameworkEditorFramework" ("name", "version", "description", "visible")
       VALUES ('e2e', '1.0', 'Seeded by the end-to-end suite.', true)
       RETURNING "id"`,
    );
    const frameworkId = framework.rows[0].id;

    const requirement = await client.query<{ id: string }>(
      `INSERT INTO "FrameworkEditorRequirement"
              ("frameworkId", "name", "identifier", "description")
       VALUES ($1, 'Access control policy', 'E2E.1', 'Seeded requirement.')
       RETURNING "id"`,
      [frameworkId],
    );

    const instance = await client.query<{ id: string }>(
      `INSERT INTO "FrameworkInstance" ("organizationId", "frameworkId")
       VALUES ($1, $2)
       RETURNING "id"`,
      [organizationId, frameworkId],
    );

    await client.query(
      `INSERT INTO "RequirementMap" ("requirementId", "controlId", "frameworkInstanceId")
       VALUES ($1, $2, $3)`,
      [requirement.rows[0].id, controlId, instance.rows[0].id],
    );
  });
}

/** Any member of the org. Audit rows need a createdById. */
async function anyMemberId(client: Client, organizationId: string): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    `SELECT "id" FROM "Member" WHERE "organizationId" = $1 LIMIT 1`,
    [organizationId],
  );
  if (!rows[0]) {
    throw new Error(`No member for organization ${organizationId}.`);
  }
  return rows[0].id;
}

export async function seedVendor(organizationId: string, name = 'E2E Vendor'): Promise<string> {
  return withClient(async (client) => {
    // description and updatedAt are both NOT NULL, and updatedAt has no
    // database default.
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO "Vendor" ("name", "description", "updatedAt", "organizationId")
       VALUES ($1, 'Seeded by the end-to-end suite.', NOW(), $2)
       RETURNING "id"`,
      [name, organizationId],
    );
    return rows[0].id;
  });
}

/**
 * An audit program with one plan, and optionally one finding attached.
 *
 * The plan detail page used to render "Audit plan not found" because it
 * called API routes that never existed (#348). Reaching that page needs
 * a real program and plan, and the finding is what proves the rows are
 * not blank — the old code read `title`, a column Finding does not have.
 */
export async function seedAuditPlan(
  organizationId: string,
  options: { findingContent?: string } = {},
): Promise<{ programId: string; planId: string }> {
  return withClient(async (client) => {
    const createdById = await anyMemberId(client, organizationId);

    // updatedAt is NOT NULL with no default on both tables.
    const program = await client.query<{ id: string }>(
      `INSERT INTO "AuditProgram" ("name", "year", "updatedAt", "organizationId", "createdById")
       VALUES ('E2E Programme', 2026, NOW(), $1, $2)
       RETURNING "id"`,
      [organizationId, createdById],
    );
    const programId = program.rows[0].id;

    const plan = await client.query<{ id: string }>(
      `INSERT INTO "AuditPlan" ("name", "updatedAt", "auditProgramId", "organizationId", "createdById")
       VALUES ('E2E Plan', NOW(), $1, $2, $3)
       RETURNING "id"`,
      [programId, organizationId, createdById],
    );
    const planId = plan.rows[0].id;

    if (options.findingContent) {
      const finding = await client.query<{ id: string }>(
        `INSERT INTO "Finding" ("content", "updatedAt", "createdById", "organizationId")
         VALUES ($1, NOW(), $2, $3)
         RETURNING "id"`,
        [options.findingContent, createdById, organizationId],
      );
      await client.query(
        `INSERT INTO "AuditPlanFinding" ("auditPlanId", "findingId") VALUES ($1, $2)`,
        [planId, finding.rows[0].id],
      );
    }

    return { programId, planId };
  });
}

/** Read a control's review dates back, to prove a clear actually cleared. */
export async function readControlReviewDates(
  controlId: string,
): Promise<{ lastReviewDate: Date | null; nextReviewDate: Date | null }> {
  return withClient(async (client) => {
    const { rows } = await client.query(
      `SELECT "lastReviewDate", "nextReviewDate" FROM "Control" WHERE "id" = $1`,
      [controlId],
    );
    return rows[0];
  });
}

/** How many scope rows a plan has. Used to wait for a save to land. */
export async function countAuditPlanScope(planId: string): Promise<number> {
  return withClient(async (client) => {
    const { rows } = await client.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM "AuditPlanScope" WHERE "auditPlanId" = $1`,
      [planId],
    );
    return Number(rows[0].count);
  });
}
