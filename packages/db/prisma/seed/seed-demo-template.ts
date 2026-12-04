// Demo sandbox TEMPLATE seed (plans/2026-10-28_self-onboarding-plan.md, Phase 2.2).
//
// Builds ONE organization, slug `demo-template` (isDemo: true, demoExpiresAt:
// null), that the API's demo-sandbox module copies into a personal sandbox for
// every visitor of app.matproof.com/<locale>/demo. It is never used directly by
// a person: it has no real members, only fake team members on the
// `demo.matproof.invalid` domain (RFC 2606 — undeliverable, cannot log in).
//
// Safety:
//   - Refuses to run unless MATPROOF_SEED_DEMO_TEMPLATE=1.
//   - Reads ONLY `DEMO_TEMPLATE_DATABASE_URL`. It deliberately ignores
//     DATABASE_URL / DIRECT_DATABASE_URL, because bun auto-loads
//     packages/db/.env, which points at PRODUCTION. You have to name the
//     target database on the command line every time.
//   - Only ever creates or replaces the org with slug `demo-template`. If an
//     org with that slug exists but is not flagged isDemo with a null
//     demoExpiresAt, it refuses rather than delete it.
//
// Run (staging):
//   MATPROOF_SEED_DEMO_TEMPLATE=1 \
//   DEMO_TEMPLATE_DATABASE_URL="<staging DIRECT (non-pooler) url>" \
//   bun packages/db/prisma/seed/seed-demo-template.ts
//
// Re-running replaces the template. Existing sandboxes are separate orgs and
// are not touched.

if (process.env.MATPROOF_SEED_DEMO_TEMPLATE !== '1') {
  console.error(
    'Refusing to run.\n\n' +
      'seed-demo-template.ts replaces the `demo-template` organization.\n' +
      'Set MATPROOF_SEED_DEMO_TEMPLATE=1 and DEMO_TEMPLATE_DATABASE_URL=<target> when you are\n' +
      'certain of the target database.',
  );
  process.exit(1);
}

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from '@prisma/client';
import { stripSslMode } from './db-url';

const rawUrl = process.env.DEMO_TEMPLATE_DATABASE_URL;
if (!rawUrl) {
  console.error(
    'DEMO_TEMPLATE_DATABASE_URL is required (DATABASE_URL is ignored on purpose: packages/db/.env is PROD).',
  );
  process.exit(1);
}
const isLocalhost = /localhost|127\.0\.0\.1|::1/.test(rawUrl);
const ssl = isLocalhost ? undefined : { rejectUnauthorized: false };
const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: ssl !== undefined ? stripSslMode(rawUrl) : rawUrl,
    ssl,
  }),
  transactionOptions: { timeout: 120_000, maxWait: 20_000 },
});

// ─── Constants ────────────────────────────────────────────────
const DEMO_TEMPLATE_SLUG = 'demo-template';
const DEMO_EMAIL_DOMAIN = 'demo.matproof.invalid';
const ISO27001_FRAMEWORK_ID = 'frk_681ecc34e85064efdbb76993';
const NIS2_FRAMEWORK_ID = 'frk_6820c8b318a6d88bf2c4586d';
const FRAMEWORK_IDS = [ISO27001_FRAMEWORK_ID, NIS2_FRAMEWORK_ID];

// Task templates the integration checks map to (packages/integration-platform/src/task-mappings.ts).
const TT_TWO_FACTOR = 'frk_tt_68406cd9dde2d8cd4c463fe0';
const TT_EMPLOYEE_ACCESS = 'frk_tt_68406ca292d9fffb264991b9';
const TT_SECURE_CODE = 'frk_tt_68406e353df3bc002994acef';
const TT_CODE_CHANGES = 'frk_tt_68406d64f09f13271c14dd01';
const TT_SANITIZED_INPUTS = 'frk_tt_68406eedf0f0ddd220ea19c2';

const COMPANY = {
  name: 'Brightline Analytics GmbH',
  website: 'https://brightline-analytics.example',
  domain: 'brightline-analytics.example',
};

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

// Deterministic pseudo-random so every re-seed produces the same template.
let seed = 42;
function rand(): number {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
}

const FAKE_TEAM = [
  { name: 'Anna Schmidt', local: 'anna.schmidt', role: 'admin', department: 'it' as const, jobTitle: 'CISO' },
  { name: 'Jonas Weber', local: 'jonas.weber', role: 'admin', department: 'itsm' as const, jobTitle: 'CTO' },
  { name: 'Lena Fischer', local: 'lena.fischer', role: 'employee', department: 'hr' as const, jobTitle: 'Head of People' },
];

// ─── Step 1: replace the template org (and only it) ───────────
async function removeExistingTemplate(): Promise<void> {
  const existing = await prisma.organization.findUnique({
    where: { slug: DEMO_TEMPLATE_SLUG },
    select: { id: true, isDemo: true, demoExpiresAt: true },
  });
  if (!existing) {
    console.log('No existing template org.');
    return;
  }
  if (!existing.isDemo || existing.demoExpiresAt !== null) {
    throw new Error(
      `Org with slug ${DEMO_TEMPLATE_SLUG} (${existing.id}) is not a demo template ` +
        '(isDemo must be true and demoExpiresAt null). Refusing to delete it.',
    );
  }
  const members = await prisma.member.findMany({
    where: { organizationId: existing.id },
    select: { userId: true },
  });
  await prisma.$transaction(async (tx) => {
    // AuditLog.organization is onDelete: Restrict. The template has no human
    // users, so any rows are seed noise; drop them rather than archive.
    await tx.auditLog.deleteMany({ where: { organizationId: existing.id } });
    await tx.organization.delete({ where: { id: existing.id } });
  });
  // Fake template users only (never touch a user outside the demo domain).
  await prisma.user.deleteMany({
    where: {
      id: { in: members.map((m) => m.userId) },
      email: { endsWith: `@${DEMO_EMAIL_DOMAIN}` },
      members: { none: {} },
    },
  });
  console.log(`Deleted previous template org ${existing.id}.`);
}

// ─── Step 2: org, fake team, company profile ──────────────────
async function createOrg() {
  const org = await prisma.organization.create({
    data: {
      name: COMPANY.name,
      slug: DEMO_TEMPLATE_SLUG,
      website: COMPANY.website,
      // Enterprise + no trialEndsAt: the [orgId] layout's trial/card walls do
      // not apply, and nothing treats the template (or its copies) as a trial.
      plan: 'enterprise',
      onboardingCompleted: true,
      hasAccess: true,
      isDemo: true,
      demoExpiresAt: null,
      employeeCount: 120,
      identityProvider: 'google-workspace',
      locale: 'en',
      policyLanguage: 'en',
    },
  });

  const memberIds: string[] = [];
  for (const p of FAKE_TEAM) {
    const user = await prisma.user.create({
      data: {
        name: p.name,
        email: `${p.local}.template@${DEMO_EMAIL_DOMAIN}`,
        emailVerified: true,
        emailNotificationsUnsubscribed: true,
      },
    });
    const member = await prisma.member.create({
      data: {
        organizationId: org.id,
        userId: user.id,
        role: p.role,
        department: p.department,
        jobTitle: p.jobTitle,
      },
    });
    memberIds.push(member.id);
  }

  await prisma.onboarding.create({
    data: {
      organizationId: org.id,
      policies: true,
      employees: true,
      vendors: true,
      integrations: true,
      risk: true,
      team: true,
      tasks: true,
      triggerJobCompleted: true,
    },
  });

  const profile: Array<[string, string, string[]]> = [
    ['What does the company do?', 'Brightline Analytics builds a B2B SaaS platform for supply-chain demand forecasting, used by mid-sized manufacturers and retailers in the EU.', ['company']],
    ['How many employees does the company have?', '120 employees, 45 of them in engineering. Offices in Berlin and Lisbon, remote-friendly.', ['company']],
    ['Where is customer data hosted?', 'AWS eu-central-1 (Frankfurt), with backups in eu-west-1 (Ireland). No customer data leaves the EU.', ['infrastructure']],
    ['Which identity provider is used?', 'Google Workspace is the identity provider. SSO via SAML for all business tools; 2-Step Verification is enforced for all staff.', ['identity']],
    ['Which frameworks are in scope?', 'ISO/IEC 27001:2022 certification (target audit in Q2) and NIS2, as an important entity in the digital infrastructure sector.', ['compliance']],
    ['How is source code managed?', 'GitHub organisation with branch protection on all production repositories, mandatory reviews and Dependabot security updates.', ['engineering']],
  ];
  await prisma.context.createMany({
    data: profile.map(([question, answer, tags]) => ({ organizationId: org.id, question, answer, tags })),
  });

  console.log(`Created template org ${org.name} (${org.id}) with ${memberIds.length} fake members.`);
  return { org, memberIds };
}

// Policy templates hold a full TipTap doc; Policy.content is its inner node
// array (same as apps/app/src/actions/organization/lib/initialize-organization.ts).
function extractTipTapContentArray(content: unknown): Prisma.InputJsonValue[] {
  if (Array.isArray(content)) return content as Prisma.InputJsonValue[];
  if (content && typeof content === 'object' && (content as { type?: unknown }).type === 'doc') {
    const inner = (content as { content?: unknown }).content;
    if (Array.isArray(inner)) return inner as Prisma.InputJsonValue[];
  }
  return [];
}

// The onboarding AI normally tailors the template placeholders; the demo
// template fills them with the sample company's facts instead.
const PLACEHOLDERS: Record<string, string> = {
  '{{COMPANY}}': COMPANY.name,
  '{{CRITICAL}}': 'the forecasting platform and customer data',
  '{{GEO}}': 'the EU (Germany and Portugal)',
  '{{DATA}}': 'customer sales and inventory data',
  '{{DEVICES}}': 'company-managed MacBooks',
  '{{INDUSTRY}}': 'B2B SaaS',
  '{{LOCATION}}': 'Berlin and Lisbon',
  '{{EMPLOYEES}}': '120',
};

function fillPlaceholders(nodes: Prisma.InputJsonValue[]): Prisma.InputJsonValue[] {
  let json = JSON.stringify(nodes);
  for (const [key, value] of Object.entries(PLACEHOLDERS)) {
    json = json.split(key).join(value.replace(/["\\]/g, ''));
  }
  return JSON.parse(json) as Prisma.InputJsonValue[];
}

// ─── Step 3: frameworks (ISO 27001 + NIS2) ────────────────────
async function initializeFrameworks(organizationId: string) {
  const frameworks = await prisma.frameworkEditorFramework.findMany({
    where: { id: { in: FRAMEWORK_IDS } },
    include: { requirements: { select: { id: true } } },
  });
  if (frameworks.length !== FRAMEWORK_IDS.length) {
    throw new Error(
      `Expected frameworks ${FRAMEWORK_IDS.join(', ')}; found ${frameworks.map((f) => f.id).join(', ')}. Run the framework seed first.`,
    );
  }

  return prisma.$transaction(async (tx) => {
    const requirementIds = frameworks.flatMap((f) => f.requirements.map((r) => r.id));
    const reqToFramework = new Map<string, string>();
    for (const f of frameworks) for (const r of f.requirements) reqToFramework.set(r.id, f.id);

    const controlTemplates = await tx.frameworkEditorControlTemplate.findMany({
      where: { requirements: { some: { id: { in: requirementIds } } } },
      select: {
        id: true,
        name: true,
        description: true,
        requirements: { where: { id: { in: requirementIds } }, select: { id: true } },
        policyTemplates: { select: { id: true } },
        taskTemplates: { select: { id: true } },
      },
    });
    const ctIds = controlTemplates.map((c) => c.id);

    const policyTemplates = await tx.frameworkEditorPolicyTemplate.findMany({
      where: { controlTemplates: { some: { id: { in: ctIds } } } },
    });
    const taskTemplates = await tx.frameworkEditorTaskTemplate.findMany({
      where: { controlTemplates: { some: { id: { in: ctIds } } } },
    });

    const instanceByFramework = new Map<string, string>();
    for (const f of frameworks) {
      const fi = await tx.frameworkInstance.create({
        data: { organizationId, frameworkId: f.id },
        select: { id: true },
      });
      instanceByFramework.set(f.id, fi.id);
    }

    await tx.control.createMany({
      data: controlTemplates.map((ct) => ({
        name: ct.name,
        description: ct.description,
        organizationId,
        controlTemplateId: ct.id,
      })),
    });
    await tx.policy.createMany({
      data: policyTemplates.map((pt) => ({
        name: pt.name,
        description: pt.description,
        department: pt.department,
        frequency: pt.frequency,
        content: fillPlaceholders(extractTipTapContentArray(pt.content)),
        organizationId,
        policyTemplateId: pt.id,
      })),
    });
    await tx.task.createMany({
      data: taskTemplates.map((tt) => ({
        title: tt.name,
        description: tt.description,
        automationStatus: tt.automationStatus,
        organizationId,
        taskTemplateId: tt.id,
      })),
    });

    const [controls, policies, tasks] = await Promise.all([
      tx.control.findMany({ where: { organizationId }, select: { id: true, controlTemplateId: true } }),
      tx.policy.findMany({ where: { organizationId }, select: { id: true, policyTemplateId: true } }),
      tx.task.findMany({ where: { organizationId }, select: { id: true, taskTemplateId: true } }),
    ]);
    const ctMap = new Map(controls.map((c) => [c.controlTemplateId!, c.id]));
    const ptMap = new Map(policies.map((p) => [p.policyTemplateId!, p.id]));
    const ttMap = new Map(tasks.map((t) => [t.taskTemplateId!, t.id]));

    const reqMaps: Prisma.RequirementMapCreateManyInput[] = [];
    for (const ct of controlTemplates) {
      const controlId = ctMap.get(ct.id);
      if (!controlId) continue;
      for (const r of ct.requirements) {
        const frameworkId = reqToFramework.get(r.id);
        const frameworkInstanceId = frameworkId ? instanceByFramework.get(frameworkId) : undefined;
        if (frameworkInstanceId) reqMaps.push({ controlId, requirementId: r.id, frameworkInstanceId });
      }
      const policyIds = ct.policyTemplates.map((p) => ptMap.get(p.id)).filter((x): x is string => !!x);
      const taskIds = ct.taskTemplates.map((t) => ttMap.get(t.id)).filter((x): x is string => !!x);
      if (policyIds.length || taskIds.length) {
        await tx.control.update({
          where: { id: controlId },
          data: {
            policies: { connect: policyIds.map((id) => ({ id })) },
            tasks: { connect: taskIds.map((id) => ({ id })) },
          },
        });
      }
    }
    if (reqMaps.length) await tx.requirementMap.createMany({ data: reqMaps, skipDuplicates: true });

    console.log(
      `Frameworks: ${controls.length} controls, ${policies.length} policies, ${tasks.length} tasks, ${reqMaps.length} requirement maps.`,
    );
    return { controls, policies, tasks };
  });
}

// ─── Step 4: policy + task states ─────────────────────────────
async function customizePolicies(policies: { id: string }[], memberIds: string[]) {
  const [ciso, cto] = memberIds as [string, string, string];
  for (let i = 0; i < policies.length; i++) {
    const p = policies[i]!;
    const assigneeId = i % 2 === 0 ? ciso : cto;
    if (i < Math.ceil(policies.length * 0.4)) {
      const policy = await prisma.policy.update({
        where: { id: p.id },
        data: {
          status: 'published',
          lastPublishedAt: daysAgo(60 - (i % 50)),
          reviewDate: daysAgo(-300 + (i % 50)),
          assigneeId,
          approverId: ciso,
          currentVersion: 1,
        },
        select: { id: true, content: true },
      });
      await prisma.policyVersion.create({
        data: {
          policyId: policy.id,
          version: 1,
          content: policy.content as Prisma.InputJsonValue[],
          changelog: 'Initial approved version',
          publishedBy: ciso,
        },
      });
    } else if (i < Math.ceil(policies.length * 0.55)) {
      await prisma.policy.update({ where: { id: p.id }, data: { status: 'needs_review', assigneeId, approverId: ciso } });
    } else {
      await prisma.policy.update({ where: { id: p.id }, data: { assigneeId } });
    }
  }
}

async function customizeTasks(tasks: { id: string; taskTemplateId: string | null }[], memberIds: string[]) {
  // The tasks the integration checks verify get states matching the check results.
  const pinned: Record<string, 'done' | 'failed' | 'in_progress'> = {
    [TT_EMPLOYEE_ACCESS]: 'done',
    [TT_CODE_CHANGES]: 'done',
    [TT_SANITIZED_INPUTS]: 'done',
    [TT_TWO_FACTOR]: 'failed',
    [TT_SECURE_CODE]: 'failed',
  };
  for (const t of tasks) {
    const assigneeId = memberIds[Math.floor(rand() * memberIds.length)]!;
    const r = rand();
    const status =
      (t.taskTemplateId && pinned[t.taskTemplateId]) ||
      (r < 0.35 ? 'done' : r < 0.55 ? 'in_progress' : r < 0.6 ? 'not_relevant' : r < 0.65 ? 'in_review' : 'todo');
    await prisma.task.update({
      where: { id: t.id },
      data: {
        status,
        frequency: 'quarterly',
        assigneeId,
        lastCompletedAt: status === 'done' ? daysAgo(1 + Math.floor(rand() * 40)) : null,
      },
    });
  }
}

// ─── Step 5: risks, vendors, findings ─────────────────────────
async function createRisksAndVendors(organizationId: string, memberIds: string[]) {
  const [ciso, cto] = memberIds as [string, string, string];
  const risks: Omit<Prisma.RiskCreateManyInput, 'organizationId'>[] = [
    { title: 'Phishing leads to account takeover', description: 'A staff member enters credentials on a phishing page and an attacker gains access to Google Workspace and connected SaaS tools.', category: 'people', status: 'open', likelihood: 'likely', impact: 'major', residualLikelihood: 'unlikely', residualImpact: 'moderate', treatmentStrategy: 'mitigate', treatmentStrategyDescription: 'Enforce 2-Step Verification for all users, quarterly phishing simulations, security awareness training at onboarding.' },
    { title: 'Ransomware on production infrastructure', description: 'Encryption of production databases or backups interrupts the forecasting service for customers.', category: 'technology', status: 'open', likelihood: 'possible', impact: 'severe', residualLikelihood: 'unlikely', residualImpact: 'major', treatmentStrategy: 'mitigate', treatmentStrategyDescription: 'Immutable cross-region backups, EDR on all laptops, tested restore runbook (RTO 4h / RPO 1h).' },
    { title: 'Cloud provider concentration (AWS)', description: 'All production workloads run on a single cloud provider. NIS2 Art. 21 expects supply-chain risk to be assessed.', category: 'vendor_management', status: 'open', likelihood: 'possible', impact: 'major', residualLikelihood: 'possible', residualImpact: 'moderate', treatmentStrategy: 'accept', treatmentStrategyDescription: 'Accepted by management for 2026. Exit plan documented; multi-region deployment within AWS.' },
    { title: 'Vulnerable open-source dependencies', description: 'Known CVEs in third-party libraries reach production because updates are not merged quickly.', category: 'technology', status: 'pending', likelihood: 'likely', impact: 'moderate', residualLikelihood: 'unlikely', residualImpact: 'minor', treatmentStrategy: 'mitigate', treatmentStrategyDescription: 'Dependabot security updates on all repositories, weekly patch review, critical CVEs fixed within 72h.' },
    { title: 'Late NIS2 incident notification', description: 'A significant incident is not reported to the BSI within 24 hours (early warning) as required by NIS2 Art. 23.', category: 'regulatory', status: 'open', likelihood: 'possible', impact: 'major', residualLikelihood: 'very_unlikely', residualImpact: 'moderate', treatmentStrategy: 'mitigate', treatmentStrategyDescription: 'Incident classification matrix, on-call rota, pre-filled notification templates, annual tabletop exercise.' },
    { title: 'Leaver keeps access to SaaS tools', description: 'Accounts of former employees stay active in tools outside the identity provider.', category: 'people', status: 'open', likelihood: 'possible', impact: 'moderate', residualLikelihood: 'unlikely', residualImpact: 'minor', treatmentStrategy: 'mitigate', treatmentStrategyDescription: 'Automated offboarding via Google Workspace, monthly access review evidenced by the integration check.' },
    { title: 'Unreviewed changes to production', description: 'Code reaches production without peer review, introducing defects or malicious changes.', category: 'operations', status: 'closed', likelihood: 'possible', impact: 'moderate', residualLikelihood: 'very_unlikely', residualImpact: 'minor', treatmentStrategy: 'mitigate', treatmentStrategyDescription: 'Branch protection with mandatory reviews on all production repositories (verified daily by the GitHub check).' },
    { title: 'Customer data processed outside the EU', description: 'A sub-processor transfers personal data to a third country without adequate safeguards.', category: 'regulatory', status: 'open', likelihood: 'unlikely', impact: 'major', residualLikelihood: 'very_unlikely', residualImpact: 'moderate', treatmentStrategy: 'transfer', treatmentStrategyDescription: 'DPAs with SCCs for all sub-processors, EU data residency contractually required for core vendors.' },
  ];
  await prisma.risk.createMany({
    data: risks.map((r, i) => ({ ...r, organizationId, assigneeId: i % 2 === 0 ? ciso : cto })),
  });

  const vendors = [
    { name: 'Amazon Web Services', description: 'Cloud infrastructure: compute, databases, storage and backups for the production platform.', category: 'cloud' as const, status: 'assessed' as const, criticality: 'critical' as const, website: 'https://aws.amazon.com', dataProcessingCountry: 'DE (eu-central-1)', providerCountry: 'US', exitStrategyStatus: 'documented' as const, hasAuditRights: true, inherentProbability: 'possible' as const, inherentImpact: 'severe' as const, residualProbability: 'unlikely' as const, residualImpact: 'major' as const, isSubProcessor: true },
    { name: 'Google Workspace', description: 'Identity provider, email, documents and calendars for all staff.', category: 'software_as_a_service' as const, status: 'assessed' as const, criticality: 'critical' as const, website: 'https://workspace.google.com', dataProcessingCountry: 'EU', providerCountry: 'US', exitStrategyStatus: 'documented' as const, hasAuditRights: false, inherentProbability: 'unlikely' as const, inherentImpact: 'major' as const, residualProbability: 'very_unlikely' as const, residualImpact: 'moderate' as const, isSubProcessor: true },
    { name: 'GitHub', description: 'Source code hosting, CI/CD pipelines and dependency scanning.', category: 'software_as_a_service' as const, status: 'assessed' as const, criticality: 'important' as const, website: 'https://github.com', dataProcessingCountry: 'US', providerCountry: 'US', exitStrategyStatus: 'documented' as const, hasAuditRights: false, inherentProbability: 'unlikely' as const, inherentImpact: 'moderate' as const, residualProbability: 'very_unlikely' as const, residualImpact: 'minor' as const, isSubProcessor: false },
    { name: 'Stripe', description: 'Subscription billing and payment processing for customer invoices.', category: 'finance' as const, status: 'assessed' as const, criticality: 'important' as const, website: 'https://stripe.com', dataProcessingCountry: 'IE', providerCountry: 'US', exitStrategyStatus: 'in_progress' as const, hasAuditRights: true, inherentProbability: 'unlikely' as const, inherentImpact: 'moderate' as const, residualProbability: 'very_unlikely' as const, residualImpact: 'minor' as const, isSubProcessor: true },
    { name: 'Personio', description: 'HR system: employee records, onboarding and offboarding workflows.', category: 'hr' as const, status: 'in_progress' as const, criticality: 'important' as const, website: 'https://personio.com', dataProcessingCountry: 'DE', providerCountry: 'DE', exitStrategyStatus: 'not_started' as const, hasAuditRights: true, inherentProbability: 'unlikely' as const, inherentImpact: 'moderate' as const, residualProbability: 'very_unlikely' as const, residualImpact: 'minor' as const, isSubProcessor: false },
    { name: 'Datadog', description: 'Monitoring, logging and alerting for the production platform.', category: 'software_as_a_service' as const, status: 'assessed' as const, criticality: 'standard' as const, website: 'https://datadoghq.com', dataProcessingCountry: 'DE', providerCountry: 'US', exitStrategyStatus: 'not_started' as const, hasAuditRights: false, inherentProbability: 'very_unlikely' as const, inherentImpact: 'minor' as const, residualProbability: 'very_unlikely' as const, residualImpact: 'insignificant' as const, isSubProcessor: true },
    { name: 'Slack', description: 'Internal messaging and incident communication channels.', category: 'software_as_a_service' as const, status: 'not_assessed' as const, criticality: 'standard' as const, website: 'https://slack.com', dataProcessingCountry: 'DE', providerCountry: 'US', exitStrategyStatus: 'not_started' as const, hasAuditRights: false, inherentProbability: 'unlikely' as const, inherentImpact: 'minor' as const, residualProbability: 'very_unlikely' as const, residualImpact: 'insignificant' as const, isSubProcessor: false },
  ];
  for (const [i, v] of vendors.entries()) {
    await prisma.vendor.create({
      data: {
        ...v,
        organizationId,
        assigneeId: i % 2 === 0 ? ciso : cto,
        servicesProvided: v.description,
        contacts: {
          create: { name: 'Account Team', email: `vendor-contact-${i + 1}@${DEMO_EMAIL_DOMAIN}`, phone: '+49 30 0000000' },
        },
      },
    });
  }
  console.log(`Created ${risks.length} risks and ${vendors.length} vendors.`);
}

// ─── Step 6: integrations with check results + evidence ───────
type CheckSpec = {
  checkId: string;
  checkName: string;
  taskTemplateId: string;
  results: Array<{ passed: boolean; resourceType: string; resourceId: string; title: string; description: string; severity?: 'low' | 'medium' | 'high'; remediation?: string }>;
};

async function ensureProvider(slug: string, name: string, category: string): Promise<string> {
  const existing = await prisma.integrationProvider.findUnique({ where: { slug }, select: { id: true } });
  if (existing) return existing.id;
  // Normally synced from the manifests at API boot; create a minimal row if
  // this database has never booted the API.
  const created = await prisma.integrationProvider.create({ data: { slug, name, category }, select: { id: true } });
  return created.id;
}

async function createIntegrations(organizationId: string, tasks: { id: string; taskTemplateId: string | null }[]) {
  const taskByTemplate = new Map(tasks.map((t) => [t.taskTemplateId, t.id]));
  const specs: Array<{ slug: string; name: string; category: string; account: string; checks: CheckSpec[] }> = [
    {
      slug: 'google-workspace',
      name: 'Google Workspace',
      category: 'Identity & Access',
      account: COMPANY.domain,
      checks: [
        {
          checkId: 'two-factor-auth',
          checkName: '2-Step Verification Enabled',
          taskTemplateId: TT_TWO_FACTOR,
          results: [
            { passed: true, resourceType: 'user', resourceId: `anna.schmidt@${COMPANY.domain}`, title: '2-Step Verification enrolled', description: 'User has 2-Step Verification enrolled and enforced.' },
            { passed: true, resourceType: 'user', resourceId: `jonas.weber@${COMPANY.domain}`, title: '2-Step Verification enrolled', description: 'User has 2-Step Verification enrolled and enforced.' },
            { passed: false, resourceType: 'user', resourceId: `m.kowalski@${COMPANY.domain}`, title: '2-Step Verification not enrolled', description: 'User signed in 3 days ago without 2-Step Verification.', severity: 'high', remediation: 'Ask the user to enroll in 2-Step Verification, then enforce it for the organisational unit in the Admin console.' },
            { passed: false, resourceType: 'user', resourceId: `contractor.design@${COMPANY.domain}`, title: '2-Step Verification not enrolled', description: 'Contractor account without 2-Step Verification.', severity: 'medium', remediation: 'Enforce 2-Step Verification for the Contractors organisational unit.' },
          ],
        },
        {
          checkId: 'employee-access',
          checkName: 'Employee Access Review',
          taskTemplateId: TT_EMPLOYEE_ACCESS,
          results: [
            { passed: true, resourceType: 'organization', resourceId: COMPANY.domain, title: '118 active users, no suspended admins', description: 'All active accounts belong to current employees in Personio. 0 leavers with active access.' },
          ],
        },
      ],
    },
    {
      slug: 'github',
      name: 'GitHub',
      category: 'Development',
      account: 'brightline-analytics',
      checks: [
        {
          checkId: 'branch_protection',
          checkName: 'Branch Protection Enabled',
          taskTemplateId: TT_CODE_CHANGES,
          results: [
            { passed: true, resourceType: 'repository', resourceId: 'brightline-analytics/forecast-api', title: 'main is protected', description: 'Required reviews: 1. Force pushes blocked. Status checks required.' },
            { passed: true, resourceType: 'repository', resourceId: 'brightline-analytics/web-app', title: 'main is protected', description: 'Required reviews: 1. Force pushes blocked.' },
          ],
        },
        {
          checkId: 'dependabot_enabled',
          checkName: 'Dependabot Security Updates Enabled',
          taskTemplateId: TT_SECURE_CODE,
          results: [
            { passed: true, resourceType: 'repository', resourceId: 'brightline-analytics/forecast-api', title: 'Dependabot security updates on', description: 'Security updates enabled, 0 open critical alerts.' },
            { passed: false, resourceType: 'repository', resourceId: 'brightline-analytics/ml-pipeline', title: 'Dependabot security updates off', description: 'Repository has 3 open high-severity alerts and security updates are disabled.', severity: 'high', remediation: 'Enable Dependabot security updates in the repository settings (Code security and analysis).' },
          ],
        },
        {
          checkId: 'two_factor_auth',
          checkName: '2FA Enforcement',
          taskTemplateId: TT_TWO_FACTOR,
          results: [
            { passed: true, resourceType: 'organization', resourceId: 'brightline-analytics', title: '2FA required for all members', description: 'The organisation requires two-factor authentication for all 41 members.' },
          ],
        },
        {
          checkId: 'sanitized_inputs',
          checkName: 'Sanitized Inputs & Code Scanning',
          taskTemplateId: TT_SANITIZED_INPUTS,
          results: [
            { passed: true, resourceType: 'repository', resourceId: 'brightline-analytics/forecast-api', title: 'CodeQL scanning active', description: 'Code scanning ran on the last push. 0 open alerts.' },
          ],
        },
      ],
    },
  ];

  for (const spec of specs) {
    const providerId = await ensureProvider(spec.slug, spec.name, spec.category);
    const connection = await prisma.integrationConnection.create({
      data: {
        providerId,
        organizationId,
        status: 'active',
        authStrategy: 'oauth2',
        lastSyncAt: daysAgo(0),
        // No credential version is ever created for demo connections. The
        // `demo` flag lets the UI and the API guard recognise them.
        metadata: { demo: true, readOnly: true, accountName: spec.account },
      },
    });
    for (const check of spec.checks) {
      const passed = check.results.filter((r) => r.passed).length;
      const failed = check.results.length - passed;
      const started = daysAgo(0);
      await prisma.integrationCheckRun.create({
        data: {
          connectionId: connection.id,
          taskId: taskByTemplate.get(check.taskTemplateId) ?? null,
          checkId: check.checkId,
          checkName: check.checkName,
          status: failed > 0 ? 'failed' : 'success',
          failureClass: failed > 0 ? 'finding' : null,
          startedAt: started,
          completedAt: started,
          durationMs: 1800,
          totalChecked: check.results.length,
          passedCount: passed,
          failedCount: failed,
          results: {
            create: check.results.map((r) => ({
              passed: r.passed,
              resourceType: r.resourceType,
              resourceId: r.resourceId,
              title: r.title,
              description: r.description,
              severity: r.severity ?? null,
              remediation: r.remediation ?? null,
              evidence: { source: spec.slug, sample: true },
              collectedAt: started,
            })),
          },
        },
      });
    }
  }
  console.log('Created Google Workspace + GitHub demo connections with check results.');
}

async function createEvidence(organizationId: string, memberIds: string[], controls: { id: string }[]) {
  const [ciso, cto] = memberIds as [string, string, string];
  const items: Array<{ formType: Prisma.EvidenceSubmissionCreateInput['formType']; category: 'operational' | 'testing' | 'configuration'; data: Prisma.InputJsonValue; days: number }> = [
    { formType: 'board_meeting', category: 'operational', days: 20, data: { title: 'Q3 management review of the ISMS', date: daysAgo(20).toISOString().slice(0, 10), attendees: 'CEO, CTO, CISO', summary: 'Reviewed risk register, approved the 2026 security budget, accepted the AWS concentration risk.' } },
    { formType: 'penetration_test', category: 'testing', days: 45, data: { title: 'External penetration test 2026', vendor: 'Example Security Partners', date: daysAgo(45).toISOString().slice(0, 10), summary: '0 critical, 1 high (fixed), 4 medium findings. Retest passed.' } },
    { formType: 'rbac_matrix', category: 'configuration', days: 12, data: { title: 'Production access matrix', summary: '8 roles, 14 people with production access, reviewed by CISO.' } },
    { formType: 'access_request', category: 'operational', days: 5, data: { title: 'Access request: Datadog for new SRE', requester: 'Jonas Weber', approver: 'Anna Schmidt', decision: 'approved' } },
  ];
  for (const [i, item] of items.entries()) {
    const sub = await prisma.evidenceSubmission.create({
      data: {
        formType: item.formType,
        status: 'approved',
        category: item.category,
        data: item.data,
        submittedAt: daysAgo(item.days),
        reviewedAt: daysAgo(item.days - 1),
        validUntil: daysAgo(item.days - 365),
        submittedById: i % 2 === 0 ? cto : ciso,
        reviewedById: ciso,
        organizationId,
      },
    });
    const control = controls[(i * 7) % Math.max(controls.length, 1)];
    if (control) {
      await prisma.evidenceLink.create({
        data: {
          evidenceSubmissionId: sub.id,
          controlId: control.id,
          linkedById: ciso,
          organizationId,
          note: 'Sample evidence',
        },
      });
    }
  }

  // A few findings so the audit views are not empty.
  const tasks = await prisma.task.findMany({ where: { organizationId, status: 'failed' }, select: { id: true }, take: 2 });
  const findings: Array<{ content: string; status: 'open' | 'ready_for_review' | 'closed'; type: 'iso27001' | 'nis2'; severity: 'high' | 'medium' | 'low' }> = [
    { content: 'Two Google Workspace accounts sign in without 2-Step Verification (detected by the integration check).', status: 'open', type: 'iso27001', severity: 'high' },
    { content: 'Dependabot security updates are disabled on the ml-pipeline repository.', status: 'ready_for_review', type: 'nis2', severity: 'medium' },
  ];
  for (const [i, f] of findings.entries()) {
    await prisma.finding.create({
      data: { ...f, taskId: tasks[i]?.id ?? null, createdById: ciso, organizationId },
    });
  }
  console.log(`Created ${items.length} evidence submissions and ${findings.length} findings.`);
}

// ─── Main ─────────────────────────────────────────────────────
async function main() {
  console.log('=== Matproof demo TEMPLATE seed ===');
  console.log(`Target: ${rawUrl!.replace(/:[^:@/]+@/, ':***@')}`);
  try {
    // Deploy workflows pass this so every deploy is a no-op once the
    // template exists. A manual run without it rebuilds the template.
    if (process.env.DEMO_TEMPLATE_IF_MISSING === '1') {
      const existing = await prisma.organization.findUnique({
        where: { slug: DEMO_TEMPLATE_SLUG },
        select: { id: true },
      });
      if (existing) {
        console.log(`Template ${DEMO_TEMPLATE_SLUG} already exists (${existing.id}); nothing to do.`);
        return;
      }
    }
    await removeExistingTemplate();
    const { org, memberIds } = await createOrg();
    const { controls, policies, tasks } = await initializeFrameworks(org.id);
    await customizePolicies(policies, memberIds);
    await customizeTasks(tasks, memberIds);
    await createRisksAndVendors(org.id, memberIds);
    await createIntegrations(org.id, tasks);
    await createEvidence(org.id, memberIds, controls);
    console.log(`\nTemplate ready: ${org.name} (${org.id}), slug ${DEMO_TEMPLATE_SLUG}.`);
  } catch (error) {
    console.error('Template seed failed:', error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main();
