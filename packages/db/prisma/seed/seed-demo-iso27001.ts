// ISO 27001 demo seed — produces two sales-demo orgs in the founder's
// account so prospects can see both an "in-progress" and "audit-ready"
// state side by side.
//
//   --mode=in-progress   → populates an EXISTING org to ~60% complete.
//                          Default target: org_6986ffe454d6d1d827cd0496
//                          (the founder's existing Demo Finanz GmbH).
//                          Renamed to "Demo Finanz GmbH (in progress)"
//                          so the org switcher distinguishes it from
//                          the audit-ready demo.
//   --mode=audit-ready   → creates a NEW org "Demo Finanz GmbH" at 100%
//                          complete, slug demo-demo-finanz-ready.
//
// In-progress mode never deletes the existing org — it only adds the
// framework + customisation. Risks/vendors/findings/audit-log/context
// rows are skipped if any already exist, so re-runs are safe.
//
// Audit-ready mode deletes any prior org with slug demo-demo-finanz-ready
// before recreating, so re-runs always reset cleanly.
//
// Run from repo root:
//   bun packages/db/prisma/seed/seed-demo-iso27001.ts --mode=in-progress
//   bun packages/db/prisma/seed/seed-demo-iso27001.ts --mode=audit-ready
//
// Optional flags:
//   --orgId=org_xxx    Override the in-progress target (default is the
//                      founder's existing Demo Finanz GmbH).
//   --no-rename        Skip the rename to "Demo Finanz GmbH (in progress)".
//   --reset            Wipe all framework / risk / vendor / finding /
//                      audit-log / context / onboarding data in the
//                      target org BEFORE seeding. Useful for in-progress
//                      mode when the org has prior seed leftovers
//                      (e.g. DORA-themed risks from an earlier
//                      seed-demo.ts run) that would mix with the new
//                      ISO 27001 content. Has no effect in audit-ready
//                      mode (which already deletes-then-recreates).
//   --email=foo@bar    Override the owner email (default
//                      ops@example.com).
//   --yes              Skip the pre-flight confirmation prompt.

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import * as readline from 'node:readline';

// DIRECT_DATABASE_URL bypasses Prisma Accelerate's 15s transaction limit —
// the framework-init transaction creates ~350 rows and routinely exceeds 15s.
const dbUrl = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
if (!dbUrl) {
  console.error('DATABASE_URL or DIRECT_DATABASE_URL must be set.');
  process.exit(1);
}
const adapter = new PrismaPg({
  connectionString: dbUrl,
  ssl: /localhost|127\.0\.0\.1|::1/.test(dbUrl)
    ? undefined
    : { rejectUnauthorized: false },
});
const prisma = new PrismaClient({
  adapter,
  transactionOptions: { timeout: 60_000 },
});

// ─── Constants ────────────────────────────────────────────────
const ISO27001_FRAMEWORK_ID = 'frk_681ecc34e85064efdbb76993';
const DEFAULT_IN_PROGRESS_ORG_ID = 'org_6986ffe454d6d1d827cd0496';
const IN_PROGRESS_RENAME_TO = 'Demo Finanz GmbH (in progress)';
const AUDIT_READY_SLUG = 'demo-demo-finanz-ready';
const AUDIT_READY_NAME = 'Demo Finanz GmbH';
const AUDIT_READY_WEBSITE = 'https://demo-finanz.de';

// ─── Args ─────────────────────────────────────────────────────
const args = process.argv.slice(2);
function flag(name: string): string | undefined {
  const a = args.find((x) => x.startsWith(`--${name}=`));
  return a?.split('=').slice(1).join('=');
}
const MODE = flag('mode') as 'in-progress' | 'audit-ready' | undefined;
const SKIP_CONFIRM = args.includes('--yes');
const NO_RENAME = args.includes('--no-rename');
const RESET = args.includes('--reset');
const OWNER_EMAIL = flag('email') ?? 'ops@example.com';
const IN_PROGRESS_ORG_ID = flag('orgId') ?? DEFAULT_IN_PROGRESS_ORG_ID;

if (MODE !== 'in-progress' && MODE !== 'audit-ready') {
  console.error(
    'Usage: bun packages/db/prisma/seed/seed-demo-iso27001.ts \\\n' +
      '         --mode=in-progress|audit-ready \\\n' +
      '         [--orgId=org_xxx] [--no-rename] [--email=<owner-email>] [--yes]\n' +
      '\n' +
      'Modes:\n' +
      '  --mode=in-progress  → populate existing org to 60% (default target:\n' +
      `                        ${DEFAULT_IN_PROGRESS_ORG_ID})\n` +
      '  --mode=audit-ready  → create fresh "Demo Finanz GmbH" at 100%',
  );
  process.exit(1);
}

const COMPLETION = MODE === 'audit-ready' ? 100 : 60;

// ─── Helpers ──────────────────────────────────────────────────
function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}
function randomDaysAgo(min: number, max: number): Date {
  return daysAgo(Math.floor(Math.random() * (max - min + 1)) + min);
}
function pickN<T>(arr: T[], n: number): T[] {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(n, arr.length));
}
async function confirm(prompt: string): Promise<boolean> {
  if (SKIP_CONFIRM) return true;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return await new Promise((resolve) => {
    rl.question(prompt, (ans) => {
      rl.close();
      resolve(ans.trim().toLowerCase() === 'y');
    });
  });
}

// ─── Pre-flight ───────────────────────────────────────────────
async function preflight(): Promise<{ targetOrgId: string }> {
  const dbUrl = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL || '(unset)';
  const dbHost = (() => {
    try {
      return new URL(dbUrl).hostname;
    } catch {
      return '(unparseable)';
    }
  })();

  console.log('=== ISO 27001 Demo Seed — pre-flight ===');
  console.log(`DB host:           ${dbHost}`);
  console.log(`Mode:              ${MODE}`);
  console.log(`Completion:        ${COMPLETION}%`);
  console.log(`Owner email:       ${OWNER_EMAIL}`);
  console.log('');

  if (MODE === 'in-progress') {
    const existing = await prisma.organization.findUnique({
      where: { id: IN_PROGRESS_ORG_ID },
      select: { id: true, name: true, slug: true },
    });
    if (!existing) {
      console.error(`Org ${IN_PROGRESS_ORG_ID} not found.`);
      process.exit(1);
    }
    const taskCount = await prisma.task.count({
      where: { organizationId: existing.id },
    });
    const hasFramework = !!(await prisma.frameworkInstance.findFirst({
      where: { organizationId: existing.id, frameworkId: ISO27001_FRAMEWORK_ID },
    }));

    console.log(`Target org:        ${existing.name} (${existing.id})`);
    console.log(`  current tasks:   ${taskCount}`);
    console.log(`  ISO 27001:       ${hasFramework ? 'already attached' + (RESET ? ' (will be wiped + reinitialised)' : ' (init will be skipped)') : 'not attached (will be created)'}`);
    if (!NO_RENAME && existing.name !== IN_PROGRESS_RENAME_TO) {
      console.log(`Will RENAME org:   "${existing.name}" → "${IN_PROGRESS_RENAME_TO}"`);
    }
    if (RESET) {
      const fwCount = await prisma.frameworkInstance.count({
        where: { organizationId: existing.id },
      });
      const policyCount = await prisma.policy.count({
        where: { organizationId: existing.id },
      });
      const riskCount = await prisma.risk.count({
        where: { organizationId: existing.id },
      });
      const vendorCount = await prisma.vendor.count({
        where: { organizationId: existing.id },
      });
      const auditLogCount = await prisma.auditLog.count({
        where: { organizationId: existing.id },
      });
      console.log('');
      console.log('⚠️  --reset flag is set — will WIPE before seeding:');
      console.log(`     ${fwCount} framework instances (cascade → controls/policies/tasks)`);
      console.log(`     ${policyCount} policies, ${taskCount} tasks (current state)`);
      console.log(`     ${riskCount} risks, ${vendorCount} vendors`);
      console.log(`     ${auditLogCount} audit-log entries, all findings/context/onboarding`);
      console.log('     Org, Members, and User accounts are NOT touched.');
      console.log('');
    }
    console.log('Will ADD:');
    console.log('  ISO 27001 framework + ~45 controls + ~65 tasks + ~39 policies');
    console.log('  5 fake approver members (CISO/CEO/CTO/CFO/DPO with fake emails)');
    console.log(`  10 ISO 27001 risks, 12 vendors, 6 findings${RESET ? '' : ' (skipped if any exist)'}`);
    console.log('  Auditor-view context (company background, c-suite, signatory)');
    if (!RESET) {
      console.log('Will NOT delete any existing data in this org.');
    }
    console.log('');
    if (!(await confirm('Proceed? [y/N] '))) {
      console.log('Aborted.');
      process.exit(0);
    }
    return { targetOrgId: existing.id };
  } else {
    // audit-ready
    const prior = await prisma.organization.findFirst({
      where: { slug: AUDIT_READY_SLUG },
      select: { id: true, name: true },
    });
    console.log(`Demo org name:     "${AUDIT_READY_NAME}"`);
    console.log(`Demo org slug:     ${AUDIT_READY_SLUG}`);
    if (prior) {
      console.log(`Will DELETE prior demo org: ${prior.name} (${prior.id})`);
    }
    console.log(`Will CREATE: "${AUDIT_READY_NAME}" (slug ${AUDIT_READY_SLUG})`);
    console.log('  ISO 27001 framework + ~114 controls + ~180 tasks + ~60 policies');
    console.log('  5 fake approver members, 10 risks, 12 vendors, 6 findings');
    console.log('  Auditor-view context, ~12 audit log entries, onboarding synced');
    console.log('');
    console.log(`Will NOT touch ${DEFAULT_IN_PROGRESS_ORG_ID} or any other existing org.`);
    console.log('');
    if (!(await confirm('Proceed? [y/N] '))) {
      console.log('Aborted.');
      process.exit(0);
    }
    return { targetOrgId: '' };
  }
}

// ─── Step 1a: cleanup any prior audit-ready org by slug ─────
async function cleanupAuditReadyDemoOrg(): Promise<void> {
  const existing = await prisma.organization.findFirst({
    where: { slug: AUDIT_READY_SLUG },
  });
  if (existing) {
    console.log(`Deleting prior audit-ready demo org: ${existing.id}`);
    await prisma.organization.delete({ where: { id: existing.id } });
  }
}

// ─── Step 1b: create fresh audit-ready org + owner member ───
async function createAuditReadyOrgAndOwner(): Promise<{
  orgId: string;
  ownerMemberId: string;
  ownerUserId: string;
}> {
  const org = await prisma.organization.create({
    data: {
      name: AUDIT_READY_NAME,
      slug: AUDIT_READY_SLUG,
      website: AUDIT_READY_WEBSITE,
      plan: 'enterprise',
      onboardingCompleted: true,
      hasAccess: true,
    },
  });
  console.log(`Created org: ${org.name} (${org.id})`);

  const user = await prisma.user.upsert({
    where: { email: OWNER_EMAIL },
    create: {
      name: 'Malte Wagenbach',
      email: OWNER_EMAIL,
      emailVerified: true,
      isPlatformAdmin: true,
    },
    update: { isPlatformAdmin: true },
  });
  // role is comma-separated — adding `auditor` lets the founder demo
  // the /auditor route (gated to auditor-only via Role check). Real
  // customers either invite their actual auditor or temporarily add
  // the role to themselves; for the demo the multi-role is the only
  // way the founder can show /auditor without logging out.
  const member = await prisma.member.create({
    data: {
      organizationId: org.id,
      userId: user.id,
      role: 'owner,auditor',
      department: 'gov',
    },
  });
  console.log(`Owner member: ${member.id} (role: owner,auditor)`);
  return { orgId: org.id, ownerMemberId: member.id, ownerUserId: user.id };
}

// ─── Step 1bis: wipe demo-relevant data from target org ─────
// Called when --reset is passed in in-progress mode to clear any prior
// seed leftovers (e.g. DORA risks/vendors/audit-log from an earlier
// seed-demo.ts run) before seeding ISO 27001 content.
//
// Does NOT delete the org itself, the owner User, or Members. Does NOT
// touch the founder's real email/account. Hard-deletes (bypasses the
// soft-delete extension; the extension only intercepts FIND ops).
async function wipeOrgDemoData(orgId: string): Promise<void> {
  console.log(`Wiping demo data from ${orgId}…`);

  // Audit lifecycle: delete reports → plan-findings/assignments/workpapers
  // → plans → programs first so the upcoming finding/member deletes
  // don't FK-fail.
  const arpdel = await prisma.auditReport.deleteMany({
    where: { organizationId: orgId },
  });
  const planIds = await prisma.auditPlan.findMany({
    where: { organizationId: orgId },
    select: { id: true },
  });
  const planIdList = planIds.map((p) => p.id);
  const apfdel = planIdList.length
    ? await prisma.auditPlanFinding.deleteMany({
        where: { auditPlanId: { in: planIdList } },
      })
    : { count: 0 };
  const aasdel = planIdList.length
    ? await prisma.auditorAssignment.deleteMany({
        where: { auditPlanId: { in: planIdList } },
      })
    : { count: 0 };
  const wkpdel = planIdList.length
    ? await prisma.workpaper.deleteMany({
        where: { auditPlanId: { in: planIdList } },
      })
    : { count: 0 };
  const apldel = await prisma.auditPlan.deleteMany({
    where: { organizationId: orgId },
  });
  const aprdel = await prisma.auditProgram.deleteMany({
    where: { organizationId: orgId },
  });
  console.log(
    `  deleted ${arpdel.count} reports, ${apfdel.count} plan-findings, ${aasdel.count} assignments, ${wkpdel.count} workpapers, ${apldel.count} plans, ${aprdel.count} programs`,
  );

  // Findings reference Tasks; delete first so task delete doesn't FK-fail.
  const fdel = await prisma.finding.deleteMany({ where: { organizationId: orgId } });
  console.log(`  deleted ${fdel.count} findings`);

  // VendorContact's where doesn't accept relation filters in v7; collect
  // vendor IDs first, then delete contacts via vendorId IN list, then
  // delete the vendors themselves.
  const vendors = await prisma.vendor.findMany({
    where: { organizationId: orgId },
    select: { id: true },
  });
  const vendorIds = vendors.map((v) => v.id);
  const vcdel = vendorIds.length
    ? await prisma.vendorContact.deleteMany({
        where: { vendorId: { in: vendorIds } },
      })
    : { count: 0 };
  const vdel = await prisma.vendor.deleteMany({ where: { organizationId: orgId } });
  console.log(`  deleted ${vcdel.count} vendor contacts, ${vdel.count} vendors`);

  const rdel = await prisma.risk.deleteMany({ where: { organizationId: orgId } });
  console.log(`  deleted ${rdel.count} risks`);

  const aldel = await prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
  console.log(`  deleted ${aldel.count} audit-log entries`);

  const cdel = await prisma.context.deleteMany({ where: { organizationId: orgId } });
  console.log(`  deleted ${cdel.count} context rows`);

  // Framework tree: requirementMap → tasks/policies/controls → frameworkInstance.
  // requirementMap's where also doesn't accept relation filters; collect
  // frameworkInstance IDs first.
  const fwInstances = await prisma.frameworkInstance.findMany({
    where: { organizationId: orgId },
    select: { id: true },
  });
  const fwInstanceIds = fwInstances.map((f) => f.id);
  const rmdel = fwInstanceIds.length
    ? await prisma.requirementMap.deleteMany({
        where: { frameworkInstanceId: { in: fwInstanceIds } },
      })
    : { count: 0 };
  const tdel = await prisma.task.deleteMany({ where: { organizationId: orgId } });
  const pdel = await prisma.policy.deleteMany({ where: { organizationId: orgId } });
  const ctldel = await prisma.control.deleteMany({ where: { organizationId: orgId } });
  const fidel = await prisma.frameworkInstance.deleteMany({
    where: { organizationId: orgId },
  });
  console.log(
    `  deleted ${rmdel.count} requirementMaps, ${tdel.count} tasks, ${pdel.count} policies, ${ctldel.count} controls, ${fidel.count} framework instances`,
  );

  const odel = await prisma.onboarding.deleteMany({
    where: { organizationId: orgId },
  });
  console.log(`  deleted ${odel.count} onboarding rows`);
}

// ─── Step 1c: prepare in-progress target (existing org) ─────
async function prepareInProgressOrg(orgId: string): Promise<{
  orgId: string;
  ownerMemberId: string;
  ownerUserId: string;
}> {
  // Optionally rename so the org switcher distinguishes it from the
  // audit-ready demo (which keeps the bare "Demo Finanz GmbH" name).
  if (!NO_RENAME) {
    const current = await prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true },
    });
    if (current && current.name !== IN_PROGRESS_RENAME_TO) {
      await prisma.organization.update({
        where: { id: orgId },
        data: { name: IN_PROGRESS_RENAME_TO },
      });
      console.log(`Renamed: "${current.name}" → "${IN_PROGRESS_RENAME_TO}"`);
    }
  }

  // Resolve owner member.
  const ownerUser = await prisma.user.findUnique({
    where: { email: OWNER_EMAIL },
  });
  if (!ownerUser) {
    throw new Error(`User ${OWNER_EMAIL} not found in DB.`);
  }
  const ownerMember = await prisma.member.findFirst({
    where: { organizationId: orgId, userId: ownerUser.id },
  });
  if (!ownerMember) {
    throw new Error(
      `User ${OWNER_EMAIL} is not a member of ${orgId}. Add yourself via the app first.`,
    );
  }
  // Make sure the owner Member also has the `auditor` role so the
  // founder can demo the /auditor route (which is gated to auditor
  // only). role is comma-separated — append if missing, preserve any
  // existing roles.
  const existingRoles = ownerMember.role
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean);
  if (!existingRoles.includes('auditor')) {
    const newRole = [...existingRoles, 'auditor'].join(',');
    await prisma.member.update({
      where: { id: ownerMember.id },
      data: { role: newRole },
    });
    console.log(`Owner role updated: "${ownerMember.role}" → "${newRole}"`);
  }
  return { orgId, ownerMemberId: ownerMember.id, ownerUserId: ownerUser.id };
}

// ─── Step 4: create fake approver members ────────────────────
const FAKE_APPROVERS = [
  {
    name: 'Anna Müller',
    email: 'anna.mueller@demo-finanz-demo.de',
    role: 'admin' as const,
    department: 'it' as const,
    title: 'CISO',
  },
  {
    name: 'Klaus Schmidt',
    email: 'klaus.schmidt@demo-finanz-demo.de',
    role: 'admin' as const,
    department: 'itsm' as const,
    title: 'Head of IT',
  },
  {
    name: 'Sabine Weber',
    email: 'sabine.weber@demo-finanz-demo.de',
    role: 'admin' as const,
    department: 'gov' as const,
    title: 'Compliance Officer',
  },
  {
    name: 'Thomas Becker',
    email: 'thomas.becker@demo-finanz-demo.de',
    role: 'owner' as const,
    department: 'admin' as const,
    title: 'CEO',
  },
  {
    name: 'Martina Hofmann',
    email: 'martina.hofmann@demo-finanz-demo.de',
    role: 'admin' as const,
    department: 'gov' as const,
    title: 'Data Protection Officer',
  },
];

async function createFakeApprovers(orgId: string): Promise<string[]> {
  const memberIds: string[] = [];
  for (const a of FAKE_APPROVERS) {
    const user = await prisma.user.upsert({
      where: { email: a.email },
      create: { name: a.name, email: a.email, emailVerified: true },
      update: {},
    });
    let member = await prisma.member.findFirst({
      where: { organizationId: orgId, userId: user.id },
    });
    if (!member) {
      member = await prisma.member.create({
        data: {
          organizationId: orgId,
          userId: user.id,
          role: a.role,
          department: a.department,
        },
      });
    }
    memberIds.push(member.id);
  }
  console.log(`Approver members ready: ${memberIds.length}`);
  return memberIds;
}

// ─── Step 5: initialize ISO 27001 framework (skip if exists) ─
async function initializeFramework(orgId: string): Promise<{
  controls: number;
  policies: number;
  tasks: number;
  skipped: boolean;
}> {
  const existing = await prisma.frameworkInstance.findFirst({
    where: { organizationId: orgId, frameworkId: ISO27001_FRAMEWORK_ID },
  });
  if (existing) {
    const controls = await prisma.control.count({ where: { organizationId: orgId } });
    const policies = await prisma.policy.count({ where: { organizationId: orgId } });
    const tasks = await prisma.task.count({ where: { organizationId: orgId } });
    console.log(
      `Framework already attached: ${controls} controls, ${policies} policies, ${tasks} tasks (skipping init)`,
    );
    return { controls, policies, tasks, skipped: true };
  }

  const frameworksAndReqs = await prisma.frameworkEditorFramework.findMany({
    where: { id: ISO27001_FRAMEWORK_ID },
    include: { requirements: true },
  });
  if (frameworksAndReqs.length === 0) {
    throw new Error(
      `Framework ${ISO27001_FRAMEWORK_ID} not found. Run 'bun run db:seed' first.`,
    );
  }

  const result = await prisma.$transaction(
    async (tx) => {
      const requirementIds = frameworksAndReqs.flatMap((fw) =>
        fw.requirements.map((r) => r.id),
      );
      const controlTemplates = await tx.frameworkEditorControlTemplate.findMany({
        where: { requirements: { some: { id: { in: requirementIds } } } },
      });
      const controlTemplateIds = controlTemplates.map((c) => c.id);
      const policyTemplates = await tx.frameworkEditorPolicyTemplate.findMany({
        where: { controlTemplates: { some: { id: { in: controlTemplateIds } } } },
      });
      const policyTemplateIds = policyTemplates.map((p) => p.id);
      const taskTemplates = await tx.frameworkEditorTaskTemplate.findMany({
        where: { controlTemplates: { some: { id: { in: controlTemplateIds } } } },
      });
      const taskTemplateIds = taskTemplates.map((t) => t.id);

      const controlRelations = await tx.frameworkEditorControlTemplate.findMany({
        where: { id: { in: controlTemplateIds } },
        select: {
          id: true,
          requirements: { where: { id: { in: requirementIds } } },
          policyTemplates: { where: { id: { in: policyTemplateIds } } },
          taskTemplates: { where: { id: { in: taskTemplateIds } } },
        },
      });
      const groupedRelations = controlRelations.map((ct) => ({
        controlTemplateId: ct.id,
        requirementTemplateIds: ct.requirements.map((r) => r.id),
        policyTemplateIds: ct.policyTemplates.map((p) => p.id),
        taskTemplateIds: ct.taskTemplates.map((t) => t.id),
      }));

      await tx.frameworkInstance.create({
        data: { organizationId: orgId, frameworkId: ISO27001_FRAMEWORK_ID },
      });
      const frameworkInstance = await tx.frameworkInstance.findFirst({
        where: { organizationId: orgId, frameworkId: ISO27001_FRAMEWORK_ID },
        select: { id: true },
      });
      if (!frameworkInstance) throw new Error('Failed to create FrameworkInstance');

      await tx.control.createMany({
        data: controlTemplates.map((ct) => ({
          name: ct.name,
          description: ct.description,
          organizationId: orgId,
          controlTemplateId: ct.id,
        })),
      });
      await tx.policy.createMany({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        data: policyTemplates.map((pt) => ({
          name: pt.name,
          description: pt.description,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          department: pt.department as any,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          frequency: pt.frequency as any,
          // FrameworkEditorPolicyTemplate.content is `Json` (single
          // object), Policy.content is `Json[]` (array). Wrap so Prisma
          // v7 accepts the value (v6 silently coerced; v7 errors with
          // "Argument 'set' is missing").
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          content: [pt.content as any],
          organizationId: orgId,
          policyTemplateId: pt.id,
        })),
      });
      await tx.task.createMany({
        data: taskTemplates.map((tt) => ({
          title: tt.name,
          description: tt.description,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          automationStatus: tt.automationStatus as any,
          organizationId: orgId,
          taskTemplateId: tt.id,
        })),
      });

      const allControls = await tx.control.findMany({
        where: { organizationId: orgId, controlTemplateId: { in: controlTemplateIds } },
        select: { id: true, controlTemplateId: true },
      });
      const allPolicies = await tx.policy.findMany({
        where: { organizationId: orgId, policyTemplateId: { in: policyTemplateIds } },
        select: { id: true, policyTemplateId: true },
      });
      const allTasks = await tx.task.findMany({
        where: { organizationId: orgId, taskTemplateId: { in: taskTemplateIds } },
        select: { id: true, taskTemplateId: true },
      });

      const ctMap = new Map(
        allControls.filter((c) => c.controlTemplateId).map((c) => [c.controlTemplateId!, c.id]),
      );
      const ptMap = new Map(
        allPolicies.filter((p) => p.policyTemplateId).map((p) => [p.policyTemplateId!, p.id]),
      );
      const ttMap = new Map(
        allTasks.filter((t) => t.taskTemplateId).map((t) => [t.taskTemplateId!, t.id]),
      );

      const requirementMapEntries: {
        controlId: string;
        requirementId: string;
        frameworkInstanceId: string;
      }[] = [];

      for (const rel of groupedRelations) {
        const controlId = ctMap.get(rel.controlTemplateId);
        if (!controlId) continue;
        for (const reqId of rel.requirementTemplateIds) {
          requirementMapEntries.push({
            controlId,
            requirementId: reqId,
            frameworkInstanceId: frameworkInstance.id,
          });
        }
        const policiesToConnect = rel.policyTemplateIds
          .map((pid) => ptMap.get(pid))
          .filter(Boolean)
          .map((id) => ({ id: id! }));
        const tasksToConnect = rel.taskTemplateIds
          .map((tid) => ttMap.get(tid))
          .filter(Boolean)
          .map((id) => ({ id: id! }));
        if (policiesToConnect.length > 0 || tasksToConnect.length > 0) {
          await tx.control.update({
            where: { id: controlId },
            data: {
              ...(policiesToConnect.length > 0 && {
                policies: { connect: policiesToConnect },
              }),
              ...(tasksToConnect.length > 0 && {
                tasks: { connect: tasksToConnect },
              }),
            },
          });
        }
      }
      if (requirementMapEntries.length > 0) {
        await tx.requirementMap.createMany({
          data: requirementMapEntries,
          skipDuplicates: true,
        });
      }
      return {
        controls: allControls.length,
        policies: allPolicies.length,
        tasks: allTasks.length,
      };
    },
    { timeout: 60_000 },
  );
  console.log(
    `Framework initialized: ${result.controls} controls / ${result.policies} policies / ${result.tasks} tasks`,
  );
  return { ...result, skipped: false };
}

// ─── Step 6: customize policies ──────────────────────────────
async function customizePolicies(
  orgId: string,
  ownerMemberId: string,
  approverMemberIds: string[],
  pct: number,
): Promise<void> {
  const policies = await prisma.policy.findMany({
    where: { organizationId: orgId },
    select: { id: true },
  });
  const total = policies.length;
  const shuffled = [...policies].sort(() => Math.random() - 0.5);

  const publishedCount = pct >= 100 ? total : Math.floor(total * 0.6);
  const reviewCount = pct >= 100 ? 0 : Math.floor(total * 0.2);

  let idx = 0;
  for (let i = 0; i < publishedCount && idx < total; i++, idx++) {
    const approverId =
      approverMemberIds[i % approverMemberIds.length] ?? ownerMemberId;
    await prisma.policy.update({
      where: { id: shuffled[idx]!.id },
      data: {
        status: 'published',
        // Policy has lastPublishedAt (when first published) but no
        // approvedAt — approval timestamp lives on the related
        // PolicyVersion via signing/approval workflow we don't simulate.
        lastPublishedAt: randomDaysAgo(7, pct >= 100 ? 90 : 60),
        approver: { connect: { id: approverId } },
        assignee: { connect: { id: ownerMemberId } },
      },
    });
  }
  for (let i = 0; i < reviewCount && idx < total; i++, idx++) {
    await prisma.policy.update({
      where: { id: shuffled[idx]!.id },
      data: {
        status: 'needs_review',
        assignee: { connect: { id: ownerMemberId } },
      },
    });
  }
  for (; idx < total; idx++) {
    await prisma.policy.update({
      where: { id: shuffled[idx]!.id },
      data: { assignee: { connect: { id: ownerMemberId } } },
    });
  }

  console.log(
    `Policies: ${publishedCount} published, ${reviewCount} needs_review, ${total - publishedCount - reviewCount} draft`,
  );
}

// ─── Step 7: customize tasks ─────────────────────────────────
async function customizeTasks(
  orgId: string,
  ownerMemberId: string,
  approverMemberIds: string[],
  pct: number,
): Promise<void> {
  const tasks = await prisma.task.findMany({
    where: { organizationId: orgId },
    select: { id: true },
  });
  const total = tasks.length;
  const shuffled = [...tasks].sort(() => Math.random() - 0.5);

  const doneCount =
    pct >= 100 ? total : Math.floor(total * 0.6);
  const inProgressCount = pct >= 100 ? 0 : Math.floor(total * 0.2);
  const inReviewCount = pct >= 100 ? 0 : Math.floor(total * 0.1);

  let idx = 0;
  for (let i = 0; i < doneCount && idx < total; i++, idx++) {
    const approverId =
      approverMemberIds[i % approverMemberIds.length] ?? ownerMemberId;
    await prisma.task.update({
      where: { id: shuffled[idx]!.id },
      data: {
        status: 'done',
        frequency: 'quarterly',
        assignee: { connect: { id: ownerMemberId } },
        approver: { connect: { id: approverId } },
        lastCompletedAt: randomDaysAgo(7, pct >= 100 ? 90 : 60),
        approvedAt: randomDaysAgo(7, pct >= 100 ? 90 : 60),
      },
    });
  }
  for (let i = 0; i < inProgressCount && idx < total; i++, idx++) {
    await prisma.task.update({
      where: { id: shuffled[idx]!.id },
      data: {
        status: 'in_progress',
        frequency: 'quarterly',
        assignee: { connect: { id: ownerMemberId } },
      },
    });
  }
  for (let i = 0; i < inReviewCount && idx < total; i++, idx++) {
    await prisma.task.update({
      where: { id: shuffled[idx]!.id },
      data: {
        status: 'in_review',
        frequency: 'quarterly',
        assignee: { connect: { id: ownerMemberId } },
      },
    });
  }
  for (; idx < total; idx++) {
    await prisma.task.update({
      where: { id: shuffled[idx]!.id },
      data: { assignee: { connect: { id: ownerMemberId } } },
    });
  }

  console.log(
    `Tasks: ${doneCount} done, ${inProgressCount} in_progress, ${inReviewCount} in_review, ${total - doneCount - inProgressCount - inReviewCount} todo`,
  );
}

// ─── Step 8: ISO 27001 risks ─────────────────────────────────
async function createRisks(
  orgId: string,
  ownerMemberId: string,
  pct: number,
): Promise<void> {
  // Skip if any risks already exist (idempotency for re-runs).
  const existing = await prisma.risk.count({ where: { organizationId: orgId } });
  if (existing > 0) {
    console.log(`Risks already exist (${existing}) — skipping.`);
    return;
  }

  const risks = [
    {
      title: 'Phishing-Angriff auf Mitarbeiter (A.6.3)',
      description:
        'Risiko, dass Mitarbeiter Phishing-E-Mails öffnen und Anmeldedaten preisgeben. ISO 27001 Annex A.6.3 (Information security awareness, education and training).',
      category: 'people' as const,
      likelihood: 'likely' as const,
      impact: 'major' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'Quartalsweise Phishing-Simulationen, verpflichtendes Security-Awareness-Training, Multi-Factor Authentication für alle Konten.',
    },
    {
      title: 'Fehlende Verschlüsselung mobiler Endgeräte (A.7.9)',
      description:
        'Laptops und Mobilgeräte ohne Disk-Encryption — Risiko bei Verlust/Diebstahl. ISO 27001 A.7.9 (Security of assets off-premises).',
      category: 'technology' as const,
      likelihood: 'possible' as const,
      impact: 'major' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'FileVault/BitLocker auf allen Endgeräten erzwingen via MDM. Remote-Wipe konfiguriert. Regelmäßige Compliance-Checks.',
    },
    {
      title: 'Ransomware via ungepatchte Schwachstelle (A.8.8)',
      description:
        'Ungepatchte CVEs in produktiven Systemen ermöglichen Ransomware. ISO 27001 A.8.8 (Management of technical vulnerabilities).',
      category: 'technology' as const,
      likelihood: 'possible' as const,
      impact: 'severe' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'Wöchentlicher Patch-Zyklus, automatisierter Vulnerability Scan (Snyk + Dependabot), kritische CVEs binnen 48h gepatcht, Offline-Backups.',
    },
    {
      title: 'Datenverlust durch Insider-Bedrohung (A.8.2)',
      description:
        'Privilegierte Mitarbeiter könnten sensible Daten exfiltrieren. ISO 27001 A.8.2 (Privileged access rights).',
      category: 'people' as const,
      likelihood: 'unlikely' as const,
      impact: 'major' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'Least-Privilege-Prinzip, Zugriffsüberprüfung quartalsweise, DLP-Lösung (Microsoft Purview), Audit-Logs zentral aggregiert.',
    },
    {
      title: 'Cloud-Konzentrationsrisiko AWS (A.5.21)',
      description:
        'Abhängigkeit von einem einzigen Cloud-Provider für >80% der Infrastruktur. ISO 27001 A.5.21 (Managing information security in the ICT supply chain).',
      category: 'vendor_management' as const,
      likelihood: 'likely' as const,
      impact: 'major' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'Multi-Cloud-Strategie evaluiert, Exit-Plan dokumentiert, kritische Workloads identifiziert, regelmäßiger Failover-Test.',
    },
    {
      title: 'Schwache Authentifizierung von Drittanbieter-APIs (A.5.23)',
      description:
        'API-Keys statt OAuth/MTLS bei einigen Integrationen. ISO 27001 A.5.23 (Information security for use of cloud services).',
      category: 'technology' as const,
      likelihood: 'possible' as const,
      impact: 'moderate' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'Migration zu OAuth 2.0 + PKCE, Rotations-Schedule für Keys, Secrets in zentralem Vault (HashiCorp Vault) verwaltet.',
    },
    {
      title: 'Unvollständige Datensicherung (A.8.13)',
      description:
        'Backups nicht regelmäßig getestet, RPO/RTO nicht validiert. ISO 27001 A.8.13 (Information backup).',
      category: 'resilience' as const,
      likelihood: 'possible' as const,
      impact: 'severe' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'Halbjährlicher Restore-Test, geo-redundante Backups (eu-central-1 + eu-west-1), RPO ≤ 1h, RTO ≤ 4h validiert.',
    },
    {
      title: 'DSGVO-Verstöße bei Datenübermittlung in Drittländer (A.5.34)',
      description:
        'Datentransfers in die USA ohne ausreichende Schutzmaßnahmen. ISO 27001 A.5.34 + Art. 44ff DSGVO.',
      category: 'regulatory' as const,
      likelihood: 'unlikely' as const,
      impact: 'major' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'Standardvertragsklauseln (SCC) implementiert, Transfer Impact Assessments (TIA) für US-Anbieter, EU-Hosting bevorzugt.',
    },
    {
      title: 'Unzureichende physische Sicherheit am Standort (A.7.1)',
      description:
        'Büro-Zugangskontrollen unvollständig — Tailgating-Risiko. ISO 27001 A.7.1 (Physical security perimeters).',
      category: 'operations' as const,
      likelihood: 'unlikely' as const,
      impact: 'minor' as const,
      treatmentStrategy: 'accept' as const,
      treatmentStrategyDescription:
        'Risiko akzeptiert — Büro nur für Verwaltung, alle produktiven Systeme cloud-basiert. Badge-System + Kamera-Überwachung im Eingangsbereich.',
    },
    {
      title: 'Compliance-Risiko bei MaRisk/BAIT-Vorgaben (A.5.31)',
      description:
        'BaFin-Vorgaben (MaRisk, BAIT) für Finanzdienstleister erfordern ergänzende Kontrollen über ISO 27001 hinaus.',
      category: 'regulatory' as const,
      likelihood: 'possible' as const,
      impact: 'major' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'Ergänzendes BaFin-MaRisk-Mapping zu ISO 27001 Annex A erstellt, externer Compliance-Audit jährlich.',
    },
  ];

  for (let i = 0; i < risks.length; i++) {
    const r = risks[i]!;
    const isClosedAtFull = pct >= 100;
    const isPartiallyClosed = !isClosedAtFull && i < 3;
    const status = isClosedAtFull
      ? ('closed' as const)
      : isPartiallyClosed
        ? ('closed' as const)
        : i < 7
          ? ('open' as const)
          : ('pending' as const);
    await prisma.risk.create({
      // Cast away from the strict CreateInput discrimination; we're using
      // the UncheckedCreateInput shape (scalar foreign keys) deliberately.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      data: {
        ...r,
        status,
        residualLikelihood: 'unlikely' as const,
        residualImpact: 'minor' as const,
        organizationId: orgId,
        assigneeId: ownerMemberId,
      } as any,
    });
  }
  const closed = pct >= 100 ? risks.length : 3;
  const open = pct >= 100 ? 0 : 4;
  const pending = pct >= 100 ? 0 : risks.length - closed - open;
  console.log(`Risks: ${closed} closed, ${open} open, ${pending} pending`);
}

// ─── Step 9: vendors ─────────────────────────────────────────
async function createVendors(
  orgId: string,
  ownerMemberId: string,
  pct: number,
): Promise<void> {
  const existing = await prisma.vendor.count({ where: { organizationId: orgId } });
  if (existing > 0) {
    console.log(`Vendors already exist (${existing}) — skipping.`);
    return;
  }

  const vendors = [
    { name: 'Amazon Web Services (AWS)', description: 'Cloud-Infrastruktur (IaaS, PaaS) für Hosting, Compute, Storage, Datenbanken.',
      criticality: 'critical', category: 'cloud',
      services: 'IaaS, S3, RDS, Lambda', country: 'DE (Frankfurt)', contact: 'Thomas Müller', contactEmail: 'enterprise-dach@amazon.com' },
    { name: 'Microsoft 365', description: 'Produktivitätssuite — E-Mail, Office, Teams, SharePoint, Identity Provider.',
      criticality: 'important', category: 'software_as_a_service',
      services: 'E-Mail, Office, Teams', country: 'EU', contact: 'Lisa Schmidt', contactEmail: 'enterprise@microsoft.com' },
    { name: 'Cloudflare', description: 'CDN, DDoS-Schutz, WAF und DNS für die öffentliche Infrastruktur.',
      criticality: 'critical', category: 'cloud',
      services: 'CDN, DDoS-Schutz, WAF', country: 'EU/Global', contact: 'Sarah Fischer', contactEmail: 'enterprise@cloudflare.com' },
    { name: 'Stripe', description: 'Zahlungsabwicklung — Card Issuing, Recurring Billing, PCI DSS Level 1 zertifiziert.',
      criticality: 'critical', category: 'finance',
      services: 'Zahlungsabwicklung, PCI DSS Level 1', country: 'IE (Dublin)', contact: 'Sarah Fischer', contactEmail: 'enterprise-eu@stripe.com' },
    { name: 'Datadog', description: 'Observability — APM, Logging, Infrastructure Monitoring, Synthetics.',
      criticality: 'important', category: 'software_as_a_service',
      services: 'Monitoring, APM, Log Management', country: 'EU', contact: 'Marc Becker', contactEmail: 'enterprise@datadog.com' },
    { name: 'Auth0 (Okta)', description: 'Identity-as-a-Service — SSO, MFA, Identity Federation für Customer- und Workforce-Identity.',
      criticality: 'critical', category: 'software_as_a_service',
      services: 'Identity Provider, SSO, MFA', country: 'EU', contact: 'Julia Wagner', contactEmail: 'enterprise@okta.com' },
    { name: 'GitHub', description: 'Source-Code-Hosting, CI/CD (GitHub Actions), Dependency Scanning (Dependabot, CodeQL).',
      criticality: 'important', category: 'software_as_a_service',
      services: 'Source Code, CI/CD, Dependency Scanning', country: 'US', contact: 'Stefan Krause', contactEmail: 'enterprise@github.com' },
    { name: 'Sentry', description: 'Error-Tracking und Performance-Monitoring für Produktionssysteme.',
      criticality: 'standard', category: 'software_as_a_service',
      services: 'Error Tracking, Performance Monitoring', country: 'EU', contact: 'Hannah Vogel', contactEmail: 'enterprise@sentry.io' },
    { name: 'Slack', description: 'Team-Kommunikation, Channels, Workflow Builder, Integrationen.',
      criticality: 'standard', category: 'software_as_a_service',
      services: 'Team-Kommunikation, Channels', country: 'US', contact: 'Michael Weber', contactEmail: 'enterprise@slack.com' },
    { name: 'Linear', description: 'Issue-Tracking und Projekt-Management für die Engineering-Teams.',
      criticality: 'standard', category: 'software_as_a_service',
      services: 'Issue Tracking, Project Management', country: 'EU', contact: 'Felix Bauer', contactEmail: 'enterprise@linear.app' },
    { name: 'Notion', description: 'Wissensdatenbank, Dokumentation und interne Wikis.',
      criticality: 'standard', category: 'software_as_a_service',
      services: 'Wissensdatenbank, Dokumentation', country: 'US', contact: 'Lena Hartmann', contactEmail: 'enterprise@notion.so' },
    { name: 'HubSpot', description: 'CRM und Marketing-Automation für Sales und Customer Success.',
      criticality: 'important', category: 'software_as_a_service',
      services: 'CRM, Marketing Automation', country: 'EU', contact: 'Daniel Roth', contactEmail: 'enterprise@hubspot.com' },
  ];

  for (let i = 0; i < vendors.length; i++) {
    const v = vendors[i]!;
    const status =
      pct >= 100
        ? ('assessed' as const)
        : i < 6
          ? ('assessed' as const)
          : i < 9
            ? ('in_progress' as const)
            : ('not_assessed' as const);
    const vendor = await prisma.vendor.create({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      data: {
        name: v.name,
        description: v.description,
        category: v.category,
        criticality: v.criticality,
        status,
        servicesProvided: v.services,
        dataProcessingCountry: v.country,
        contractStartDate: randomDaysAgo(180, 720),
        contractEndDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        organizationId: orgId,
        assigneeId: ownerMemberId,
      } as any,
    });
    await prisma.vendorContact.create({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      data: {
        vendorId: vendor.id,
        name: v.contact,
        email: v.contactEmail,
        phone: '',
      } as any,
    });
  }
  console.log(`Vendors: ${vendors.length} (with contacts)`);
}

// ─── Step 10: findings ───────────────────────────────────────
async function createFindings(
  orgId: string,
  ownerMemberId: string,
  pct: number,
): Promise<void> {
  const existing = await prisma.finding.count({ where: { organizationId: orgId } });
  if (existing > 0) {
    console.log(`Findings already exist (${existing}) — skipping.`);
    return;
  }
  const tasks = await prisma.task.findMany({
    where: { organizationId: orgId },
    select: { id: true },
    take: 6,
  });
  if (tasks.length === 0) {
    console.log('No tasks to attach findings to — skipping.');
    return;
  }

  const findings = [
    {
      content:
        'Asset-Inventar unvollständig — 4 Endgeräte fehlen im MDM-Register. Betrifft ISO 27001 A.5.9 (Inventory of information and other associated assets).',
      type: 'iso27001' as const,
      statusForFull: 'closed' as const,
      statusForPartial: 'open' as const,
    },
    {
      content:
        'Awareness-Training für 3 neue Mitarbeiter steht aus. ISO 27001 A.6.3 (Information security awareness, education and training).',
      type: 'iso27001' as const,
      statusForFull: 'closed' as const,
      statusForPartial: 'open' as const,
    },
    {
      content:
        'Penetrationstest-Befund (mittel): Veraltete TLS-Konfiguration auf zwei Sub-Domains. ISO 27001 A.8.24 (Use of cryptography).',
      type: 'iso27001' as const,
      statusForFull: 'closed' as const,
      statusForPartial: 'ready_for_review' as const,
    },
    {
      content:
        'Lieferantenbewertung für 2 neue SaaS-Anbieter unvollständig. ISO 27001 A.5.19 (Information security in supplier relationships).',
      type: 'iso27001' as const,
      statusForFull: 'closed' as const,
      statusForPartial: 'needs_revision' as const,
    },
    {
      content:
        'Disaster-Recovery-Test erfolgreich abgeschlossen. RTO 3,2h erreicht (Ziel ≤ 4h). ISO 27001 A.5.30 (ICT readiness for business continuity).',
      type: 'iso27001' as const,
      statusForFull: 'closed' as const,
      statusForPartial: 'closed' as const,
    },
    {
      content:
        'Zugriffsrechte-Review abgeschlossen. 7 inaktive Konten deaktiviert. ISO 27001 A.5.18 (Access rights).',
      type: 'iso27001' as const,
      statusForFull: 'closed' as const,
      statusForPartial: 'closed' as const,
    },
  ];

  const count = Math.min(findings.length, tasks.length);
  for (let i = 0; i < count; i++) {
    const f = findings[i]!;
    await prisma.finding.create({
      data: {
        content: f.content,
        type: f.type,
        status: pct >= 100 ? f.statusForFull : f.statusForPartial,
        taskId: tasks[i]!.id,
        createdById: ownerMemberId,
        organizationId: orgId,
      },
    });
  }
  console.log(`Findings: ${count}`);
}

// ─── Step 10b: external-auditor flow (audit-ready mode only) ─
// Adds an external auditor Member ("Hans Berger, TÜV Rheinland"),
// rewrites the 6 findings into a realistic mid-audit mix of statuses
// (open / ready_for_review / needs_revision / closed), and creates an
// AuditProgram → AuditPlan → AuditorAssignment + AuditPlanFindings +
// a draft AuditReport so the demo can show the full audit lifecycle.
//
// Skipped in in-progress mode (60% complete) — at that stage the
// customer is still working on internal compliance; an external audit
// hasn't begun yet.
async function createExternalAuditorFlow(
  orgId: string,
  ownerMemberId: string,
  pct: number,
): Promise<void> {
  if (pct < 100) {
    console.log('Auditor flow: skipped (in-progress mode)');
    return;
  }

  // Idempotency guard: if an AuditProgram already exists, leave the
  // existing flow alone (re-runs in audit-ready mode delete the org
  // anyway, so this only matters for a future --reset scenario).
  const existingProgram = await prisma.auditProgram.findFirst({
    where: { organizationId: orgId },
  });
  if (existingProgram) {
    console.log(`Auditor flow: AuditProgram already exists — skipping.`);
    return;
  }

  // Auditor User + Member.
  const auditorUser = await prisma.user.upsert({
    where: { email: 'hans.berger@tuv-rheinland-demo.de' },
    create: {
      name: 'Hans Berger',
      email: 'hans.berger@tuv-rheinland-demo.de',
      emailVerified: true,
    },
    update: {},
  });
  let auditorMember = await prisma.member.findFirst({
    where: { organizationId: orgId, userId: auditorUser.id },
  });
  if (!auditorMember) {
    auditorMember = await prisma.member.create({
      data: {
        organizationId: orgId,
        userId: auditorUser.id,
        role: 'auditor',
        department: 'gov',
      },
    });
  }
  console.log(`Auditor: Hans Berger (${auditorMember.id})`);

  // Rewrite finding statuses into a realistic mid-audit mix.
  const allFindings = await prisma.finding.findMany({
    where: { organizationId: orgId },
    orderBy: { createdAt: 'asc' },
    select: { id: true },
  });
  const mix = [
    { status: 'open' as const, severity: 'high' as const, daysFromNowDue: 14 },
    { status: 'open' as const, severity: 'medium' as const, daysFromNowDue: 21 },
    {
      status: 'ready_for_review' as const,
      severity: 'medium' as const,
      daysFromNowDue: 7,
    },
    {
      status: 'needs_revision' as const,
      severity: 'medium' as const,
      daysFromNowDue: 10,
      revisionNote:
        'Bitte zusätzliche Evidenz für quartalsweise Zugriffsüberprüfung Q4 2025 nachreichen — Screenshot der Approval-Liste mit Datum genügt.',
    },
    { status: 'closed' as const, severity: 'low' as const, closedDaysAgo: 18 },
    { status: 'closed' as const, severity: 'low' as const, closedDaysAgo: 24 },
  ];
  for (let i = 0; i < allFindings.length && i < mix.length; i++) {
    const m = mix[i]!;
    const isClosed = m.status === 'closed';
    await prisma.finding.update({
      where: { id: allFindings[i]!.id },
      data: {
        status: m.status,
        severity: m.severity,
        // Findings that auditors created during the audit get the
        // auditor as the creator (overriding the owner).
        createdBy: { connect: { id: auditorMember.id } },
        ...(m.revisionNote ? { revisionNote: m.revisionNote } : {}),
        ...(isClosed
          ? {
              closedAt: randomDaysAgo(7, 30),
              closedBy: { connect: { id: auditorMember.id } },
              dueDate: null,
            }
          : {
              dueDate: new Date(
                Date.now() + (m.daysFromNowDue ?? 14) * 24 * 60 * 60 * 1000,
              ),
              closedAt: null,
              closedBy: { disconnect: true },
            }),
      },
    });
  }
  console.log(
    `Findings: rewritten — 2 open / 1 ready_for_review / 1 needs_revision / 2 closed`,
  );

  // Audit program (annual ISO 27001 external audit).
  const program = await prisma.auditProgram.create({
    data: {
      name: 'ISO 27001:2022 — Annual External Audit',
      description:
        'Jährlicher externer ISO-27001-Audit-Zyklus durch akkreditierte Zertifizierungsstelle (TÜV Rheinland Cert).',
      status: 'active',
      frequency: 'annual',
      year: 2026,
      startDate: new Date('2026-04-01'),
      endDate: new Date('2026-12-31'),
      organizationId: orgId,
      frameworkId: ISO27001_FRAMEWORK_ID,
      leadAuditorId: auditorMember.id,
      createdById: ownerMemberId,
    },
  });
  console.log(`AuditProgram: ${program.id}`);

  // Audit plan (Stage 2 certification audit, currently in fieldwork).
  const plan = await prisma.auditPlan.create({
    data: {
      name: 'Stage 2 Certification Audit — Q2 2026',
      description:
        'Stage-2-Audit zur Erstzertifizierung ISO 27001:2022. Vor-Ort-Bewertung des ISMS, Stichprobenprüfung der Kontrollen, Befragung der C-Suite und ausgewählter Mitarbeiter.',
      status: 'fieldwork',
      scope:
        '## Geltungsbereich\n\n- Cloud-Banking-Plattform (Frontend, Backend-Microservices, Datenbanken)\n- Entwicklungs-, Staging- und Produktionsumgebungen\n- Hauptsitz München (47 MA)\n- Alle externen ICT-Dienstleister (siehe Lieferantenregister)',
      objectives:
        '## Audit-Ziele\n\n1. Wirksamkeit des ISMS gem. ISO 27001:2022 Klauseln 4-10\n2. Implementierung und Effektivität der Annex-A-Kontrollen\n3. Konformität mit dem Statement of Applicability\n4. Nachweis kontinuierlicher Verbesserung',
      methodology:
        'Stichprobenprüfung, Interviews, Beobachtung, Dokumentationsreview, technische Tests',
      startDate: new Date('2026-04-15'),
      endDate: new Date('2026-05-15'),
      fieldworkStart: new Date('2026-04-22'),
      fieldworkEnd: new Date('2026-05-06'),
      auditProgramId: program.id,
      organizationId: orgId,
      createdById: ownerMemberId,
    },
  });
  console.log(`AuditPlan: ${plan.id}`);

  // Auditor assignment.
  await prisma.auditorAssignment.create({
    data: {
      auditPlanId: plan.id,
      memberId: auditorMember.id,
      role: 'lead_auditor',
      area: 'Gesamtes ISMS — Lead Auditor',
      notes:
        'Hans Berger ist akkreditiert für ISO 27001 / 27017 / 27701 bei TÜV Rheinland Cert.',
    },
  });

  // Link findings to the plan.
  for (const f of allFindings) {
    await prisma.auditPlanFinding.create({
      data: { auditPlanId: plan.id, findingId: f.id },
    });
  }
  console.log(`AuditPlanFindings: ${allFindings.length} linked`);

  // Draft audit report (auditor is preparing).
  await prisma.auditReport.create({
    data: {
      title: 'ISO 27001 Stage 2 Audit Report — 2026',
      type: 'iso27001',
      status: 'draft',
      version: 1,
      executiveSummary:
        'Stage-2-Audit der Demo Finanz GmbH zeigt ein gut etabliertes ISMS mit hoher Reife. Sechs Audit-Befunde identifiziert, davon zwei abgeschlossen und vier in Bearbeitung. Empfehlung: Zertifizierung nach Schließung der offenen Punkte.',
      scope:
        'Geltungsbereich gemäß Statement of Applicability — Cloud-Banking-Plattform inkl. aller produktiven Systeme.',
      methodology:
        'Stichprobenprüfung von Kontrollen aus ISO 27001:2022 Annex A, Interviews mit C-Suite und IT-Verantwortlichen, technische Verifikation ausgewählter Implementierungen.',
      auditPeriodStart: new Date('2026-01-01'),
      auditPeriodEnd: new Date('2026-12-31'),
      reportDate: null,
      auditPlanId: plan.id,
      organizationId: orgId,
      preparedById: auditorMember.id,
    },
  });
  console.log('AuditReport: draft created');
}

// ─── Step 11: auditor-view context ───────────────────────────
async function createAuditorContext(
  orgId: string,
  pct: number,
): Promise<void> {
  // Idempotent: delete-then-recreate for the demo questions only.
  const QUESTIONS = [
    'Company Background & Overview of Operations',
    'Types of Services Provided',
    'Mission & Vision',
    'System Description',
    'Critical Vendors',
    'Subservice Organizations',
    'How many employees do you have?',
    'Who are your C-Suite executives?',
    'Who will sign off on the final report?',
  ];
  await prisma.context.deleteMany({
    where: { organizationId: orgId, question: { in: QUESTIONS } },
  });

  const cSuite = [
    { name: 'Thomas Becker', title: 'CEO' },
    { name: 'Anna Müller', title: 'CISO' },
    { name: 'Martin Lange', title: 'COO' },
    { name: 'Klaus Schmidt', title: 'CTO' },
    { name: 'Karin Berger', title: 'CFO' },
  ];
  const signatory = {
    fullName: 'Thomas Becker',
    jobTitle: 'CEO',
    email: 'thomas.becker@demo-finanz-demo.de',
  };

  const partial = pct < 100;
  const data: Array<{ question: string; answer: string }> = [
    {
      question: 'Company Background & Overview of Operations',
      answer:
        'Demo Finanz GmbH ist ein 2018 gegründeter deutscher FinTech-Anbieter mit Sitz in München. Das Unternehmen entwickelt Cloud-basierte Banking-Software für Geschäftskunden im DACH-Raum. Aktuell ~47 Mitarbeiter, davon ~30% im technischen Bereich.',
    },
    {
      question: 'Types of Services Provided',
      answer:
        'API-basierte Banking-Plattform für KMU: Kontoeröffnung, Zahlungsverkehr (SEPA/SWIFT), Cards-as-a-Service, Treasury-Management. Reine SaaS-Plattform, keine eigenen Banklizenz — Partner-Bank-Modell.',
    },
    {
      question: 'Mission & Vision',
      answer:
        'Mission: Mittelständische Unternehmen im DACH-Raum mit moderner, API-first Banking-Infrastruktur ausstatten. Vision: Bis 2028 die führende B2B-Banking-API in Deutschland werden.',
    },
    {
      question: 'System Description',
      answer: partial
        ? 'Die Plattform läuft auf AWS (eu-central-1). Frontend: React/Next.js. Backend: TypeScript-Microservices. Datenbank: PostgreSQL (Neon). Identity: Auth0. Zahlungsabwicklung über Partnerbank-API + Stripe für Karten. — Detaillierte Architekturdokumentation in Bearbeitung.'
        : 'Die Plattform läuft vollständig auf AWS in eu-central-1 (Frankfurt) mit Multi-AZ-Setup. Frontend: React/Next.js auf Cloudflare. Backend: 12 TypeScript-Microservices (Node.js 20) hinter API Gateway. Primärdatenbank: PostgreSQL (Neon, geo-replicated). Cache: Redis (Upstash). Identity & Access: Auth0/Okta mit MFA. Zahlungsabwicklung über Partnerbank-API (Solaris SE) + Stripe Connect für Card Issuing. Monitoring: Datadog APM, Sentry für Error-Tracking. Audit-Logs zentral in S3 mit 7-Jahres-Retention. Encryption at Rest: AES-256 (AWS KMS-managed). Encryption in Transit: TLS 1.3.',
    },
    {
      question: 'Critical Vendors',
      answer:
        'AWS (Hosting), Cloudflare (CDN/WAF), Auth0 (IdP), Stripe (Card Issuing), Solaris SE (Banklizenz/Zahlungsverkehr), Datadog (Monitoring).',
    },
    {
      question: 'Subservice Organizations',
      answer:
        'Solaris SE (Banking-as-a-Service Provider, BaFin-lizenziert). AWS für Hosting unterhält eigene Sub-Auftragnehmer-Liste (öffentlich auf aws.amazon.com/compliance/sub-processors).',
    },
    { question: 'How many employees do you have?', answer: '47' },
    { question: 'Who are your C-Suite executives?', answer: JSON.stringify(cSuite) },
    {
      question: 'Who will sign off on the final report?',
      answer: JSON.stringify(signatory),
    },
  ];
  // For partial mode, drop the most "audit-ready" answers so the demo
  // visibly looks in-progress.
  const dataToInsert = partial
    ? data.filter(
        (d) =>
          d.question !== 'Subservice Organizations' &&
          d.question !== 'Critical Vendors',
      )
    : data;

  for (const row of dataToInsert) {
    await prisma.context.create({
      data: { organizationId: orgId, question: row.question, answer: row.answer },
    });
  }
  console.log(`Auditor context: ${dataToInsert.length} rows`);
}

// ─── Step 12: audit log + onboarding ─────────────────────────
async function createAuditLogAndOnboarding(
  orgId: string,
  ownerMemberId: string,
  ownerUserId: string | null,
  pct: number,
): Promise<void> {
  // Skip only if there's already a meaningful timeline (≥10 entries).
  // A handful of stray entries from middleware side-effects of earlier
  // steps (framework init, onboarding upsert) are normal and shouldn't
  // suppress seeding the demo timeline.
  const existing = await prisma.auditLog.count({ where: { organizationId: orgId } });
  if (existing >= 10) {
    console.log(`Audit log already populated (${existing}) — skipping.`);
  } else {
    const entries: { description: string; entityType: string; daysAgo: number }[] = [
      { description: 'Organisation auf Matproof angelegt', entityType: 'organization', daysAgo: pct >= 100 ? 180 : 90 },
      { description: 'ISO 27001:2022 Framework aktiviert', entityType: 'framework', daysAgo: pct >= 100 ? 178 : 88 },
      { description: 'Information Security Policy veröffentlicht', entityType: 'policy', daysAgo: pct >= 100 ? 160 : 70 },
      { description: 'AWS als kritischen Lieferanten registriert', entityType: 'vendor', daysAgo: pct >= 100 ? 150 : 60 },
      { description: 'Risk Assessment Workshop durchgeführt', entityType: 'risk', daysAgo: pct >= 100 ? 140 : 55 },
      { description: 'Asset Inventar abgeschlossen', entityType: 'task', daysAgo: pct >= 100 ? 120 : 45 },
      { description: 'Access Control Policy veröffentlicht', entityType: 'policy', daysAgo: pct >= 100 ? 100 : 35 },
      { description: 'Penetrationstest beauftragt', entityType: 'task', daysAgo: pct >= 100 ? 80 : 25 },
      { description: 'BCP/DR-Test erfolgreich abgeschlossen', entityType: 'task', daysAgo: pct >= 100 ? 45 : 18 },
      { description: 'Mitarbeiter-Awareness-Training Q1 abgeschlossen', entityType: 'task', daysAgo: pct >= 100 ? 30 : 12 },
      { description: 'Internes Pre-Audit ohne kritische Befunde', entityType: 'finding', daysAgo: pct >= 100 ? 14 : 7 },
      { description: 'Lieferantenbewertungen 2026 Q1 abgeschlossen', entityType: 'vendor', daysAgo: pct >= 100 ? 7 : 3 },
    ];
    if (!ownerUserId) {
      // Audit log requires a user. Resolve from owner member.
      const m = await prisma.member.findUnique({
        where: { id: ownerMemberId },
        select: { userId: true },
      });
      ownerUserId = m?.userId ?? null;
    }
    for (const entry of entries) {
      await prisma.auditLog.create({
        data: {
          organizationId: orgId,
          userId: ownerUserId!,
          memberId: ownerMemberId,
          description: entry.description,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          entityType: entry.entityType as any,
          data: { action: entry.description },
          timestamp: daysAgo(entry.daysAgo),
        },
      });
    }
    console.log(`Audit log: ${entries.length} entries`);
  }

  await prisma.onboarding.upsert({
    where: { organizationId: orgId },
    create: {
      organizationId: orgId,
      policies: true,
      employees: true,
      vendors: true,
      integrations: pct >= 100,
      risk: true,
      team: true,
      tasks: true,
      callBooked: true,
    },
    update: {
      policies: true,
      employees: true,
      vendors: true,
      integrations: pct >= 100,
      risk: true,
      team: true,
      tasks: true,
      callBooked: true,
    },
  });
  console.log('Onboarding state: synced');
}

// ─── Main ─────────────────────────────────────────────────────
async function main(): Promise<void> {
  await preflight();

  let orgId: string;
  let ownerMemberId: string;
  let ownerUserId: string;

  if (MODE === 'audit-ready') {
    await cleanupAuditReadyDemoOrg();
    const created = await createAuditReadyOrgAndOwner();
    orgId = created.orgId;
    ownerMemberId = created.ownerMemberId;
    ownerUserId = created.ownerUserId;
  } else {
    if (RESET) {
      await wipeOrgDemoData(IN_PROGRESS_ORG_ID);
    }
    const prepared = await prepareInProgressOrg(IN_PROGRESS_ORG_ID);
    orgId = prepared.orgId;
    ownerMemberId = prepared.ownerMemberId;
    ownerUserId = prepared.ownerUserId;
  }

  const approverMemberIds = await createFakeApprovers(orgId);
  const fw = await initializeFramework(orgId);

  await customizePolicies(orgId, ownerMemberId, approverMemberIds, COMPLETION);
  await customizeTasks(orgId, ownerMemberId, approverMemberIds, COMPLETION);
  await createRisks(orgId, ownerMemberId, COMPLETION);
  await createVendors(orgId, ownerMemberId, COMPLETION);
  await createFindings(orgId, ownerMemberId, COMPLETION);
  await createExternalAuditorFlow(orgId, ownerMemberId, COMPLETION);
  await createAuditorContext(orgId, COMPLETION);
  await createAuditLogAndOnboarding(orgId, ownerMemberId, ownerUserId, COMPLETION);

  const finalOrg = await prisma.organization.findUnique({
    where: { id: orgId },
    select: { name: true, slug: true },
  });

  console.log('');
  console.log('=== Done ===');
  console.log(`Org: "${finalOrg?.name}" (${orgId})`);
  console.log(`Slug: ${finalOrg?.slug}`);
  console.log(`Framework: ${fw.skipped ? 'pre-existing' : 'newly initialized'}`);
  console.log(`Controls: ${fw.controls}, Policies: ${fw.policies}, Tasks: ${fw.tasks}`);
  console.log(`Open in app: https://app.matproof.com/en/${orgId}`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
