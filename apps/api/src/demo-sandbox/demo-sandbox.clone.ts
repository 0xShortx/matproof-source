import { randomBytes } from 'node:crypto';
import type { Prisma } from '@matproof/db';
import { DEMO_EMAIL_DOMAIN } from './demo-sandbox.constants';

/**
 * Copy the demo template org into a fresh sandbox org.
 *
 * Three steps, so the mapping logic is testable without a database:
 *   1. loadTemplateSnapshot(tx, templateOrgId) — read the template rows.
 *   2. buildSandboxPlan(snapshot, options)     — PURE: new ids for every row,
 *      every foreign key remapped from template ids to sandbox ids, dates
 *      shifted so "3 days ago" in the template is "3 days ago" today.
 *   3. writeSandboxPlan(tx, plan)              — createMany + join-table
 *      inserts, inside the caller's transaction.
 *
 * What is NOT copied, on purpose:
 *   - IntegrationCredentialVersion rows. Demo connections have no credentials;
 *     their metadata says `demo: true, readOnly: true`, and the API guard
 *     blocks every connection mutation and check run for sandboxes.
 *   - Files. Evidence `data` is stripped of file/URL keys and policies lose
 *     `pdfUrl`, so a sandbox can never reference an S3 object.
 *   - AuditLog rows (hash-chained per org; a copied chain would not verify).
 *   - Anything not listed in the snapshot (assets, trust portal, devices...).
 */

// ─── Snapshot (what we read from the template) ────────────────

export interface SnapshotMember {
  id: string;
  role: string;
  department: string;
  jobTitle: string | null;
  user: { name: string; email: string };
}

export interface TemplateSnapshot {
  org: {
    id: string;
    name: string;
    website: string | null;
    createdAt: Date;
    locale: string;
    policyLanguage: string;
    employeeCount: number | null;
    identityProvider: string | null;
    evidenceApprovalEnabled: boolean;
    advancedModeEnabled: boolean;
  };
  onboarding: Record<string, unknown> | null;
  context: Array<{ question: string; answer: string; tags: string[] }>;
  members: SnapshotMember[];
  frameworkInstances: Array<{ id: string; frameworkId: string }>;
  controls: Array<{
    id: string;
    name: string;
    description: string;
    controlTemplateId: string | null;
    lastReviewDate: Date | null;
    nextReviewDate: Date | null;
  }>;
  policies: Array<{
    id: string;
    name: string;
    description: string | null;
    status: string;
    content: unknown[];
    draftContent: unknown[];
    frequency: string | null;
    department: string | null;
    isRequiredToSign: boolean;
    reviewDate: Date | null;
    visibility: string;
    visibleToDepartments: string[];
    lastPublishedAt: Date | null;
    currentVersion: number;
    assigneeId: string | null;
    approverId: string | null;
    policyTemplateId: string | null;
  }>;
  policyVersions: Array<{
    policyId: string;
    version: number;
    content: unknown[];
    changelog: string | null;
    publishedBy: string | null;
    createdAt: Date;
  }>;
  tasks: Array<{
    id: string;
    title: string;
    description: string;
    status: string;
    automationStatus: string;
    requiresEvidence: boolean;
    frequency: string | null;
    department: string | null;
    order: number;
    lastCompletedAt: Date | null;
    reviewDate: Date | null;
    approvedAt: Date | null;
    previousStatus: string | null;
    assigneeId: string | null;
    approverId: string | null;
    taskTemplateId: string | null;
  }>;
  requirementMaps: Array<{ id: string; controlId: string; requirementId: string; frameworkInstanceId: string }>;
  risks: Array<{
    id: string;
    title: string;
    description: string;
    category: string;
    department: string | null;
    status: string;
    likelihood: string;
    impact: string;
    residualLikelihood: string;
    residualImpact: string;
    treatmentStrategy: string;
    treatmentStrategyDescription: string | null;
    assigneeId: string | null;
  }>;
  vendors: Array<{
    id: string;
    data: Record<string, unknown>; // scalar columns, copied as-is
    assigneeId: string | null;
    contacts: Array<{ name: string; email: string; phone: string }>;
  }>;
  findings: Array<{
    type: string;
    status: string;
    severity: string;
    content: string;
    revisionNote: string | null;
    dueDate: Date | null;
    taskId: string | null;
    evidenceSubmissionId: string | null;
    createdById: string;
  }>;
  joins: {
    controlPolicy: Array<[string, string]>;
    controlTask: Array<[string, string]>;
    controlVendor: Array<[string, string]>;
    riskTask: Array<[string, string]>;
    taskVendor: Array<[string, string]>;
  };
  connections: Array<{
    id: string;
    providerId: string;
    status: string;
    authStrategy: string;
    metadata: unknown;
    lastSyncAt: Date | null;
  }>;
  checkRuns: Array<{
    id: string;
    connectionId: string;
    taskId: string | null;
    checkId: string;
    checkName: string;
    status: string;
    failureClass: string | null;
    startedAt: Date | null;
    completedAt: Date | null;
    durationMs: number | null;
    totalChecked: number;
    passedCount: number;
    failedCount: number;
    results: Array<{
      passed: boolean;
      resourceType: string;
      resourceId: string;
      title: string;
      description: string | null;
      severity: string | null;
      remediation: string | null;
      evidence: unknown;
      collectedAt: Date;
    }>;
  }>;
  evidenceSubmissions: Array<{
    id: string;
    formType: string;
    status: string;
    data: unknown;
    category: string | null;
    validUntil: Date | null;
    submittedAt: Date;
    reviewedAt: Date | null;
    submittedById: string;
    reviewedById: string | null;
  }>;
  evidenceLinks: Array<{
    evidenceSubmissionId: string;
    controlId: string;
    requirementMapId: string | null;
    note: string | null;
    linkedById: string;
  }>;
}

// ─── Plan (what we write) ─────────────────────────────────────

export interface SandboxPlanOptions {
  /** The visitor's (already created) demo user. Becomes the sandbox owner. */
  ownerUserId: string;
  /** Lead email, stored on the org for sales follow-up. Never used to send mail. */
  leadEmail: string;
  now: Date;
  expiresAt: Date;
  /** Injectable for tests. */
  newId?: (prefix: string) => string;
}

export interface SandboxPlan {
  organizationId: string;
  ownerMemberId: string;
  organization: Prisma.OrganizationUncheckedCreateInput;
  users: Prisma.UserCreateManyInput[];
  members: Prisma.MemberCreateManyInput[];
  onboarding: Prisma.OnboardingCreateManyInput;
  context: Prisma.ContextCreateManyInput[];
  frameworkInstances: Prisma.FrameworkInstanceCreateManyInput[];
  controls: Prisma.ControlCreateManyInput[];
  policies: Prisma.PolicyCreateManyInput[];
  policyVersions: Prisma.PolicyVersionCreateManyInput[];
  tasks: Prisma.TaskCreateManyInput[];
  requirementMaps: Prisma.RequirementMapCreateManyInput[];
  risks: Prisma.RiskCreateManyInput[];
  vendors: Prisma.VendorCreateManyInput[];
  vendorContacts: Prisma.VendorContactCreateManyInput[];
  findings: Prisma.FindingCreateManyInput[];
  connections: Prisma.IntegrationConnectionCreateManyInput[];
  checkRuns: Prisma.IntegrationCheckRunCreateManyInput[];
  checkResults: Prisma.IntegrationCheckResultCreateManyInput[];
  evidenceSubmissions: Prisma.EvidenceSubmissionCreateManyInput[];
  evidenceLinks: Prisma.EvidenceLinkCreateManyInput[];
  joins: TemplateSnapshot['joins'];
}

export function defaultNewId(prefix: string): string {
  // Same shape as generate_prefixed_cuid(): `<prefix>_<24 hex>`.
  return `${prefix}_${randomBytes(12).toString('hex')}`;
}

/** Keys that could point at a stored file. Removed from copied evidence data. */
const FILE_KEY_PATTERN = /^(file|files|filekey|fileurl|filename|s3key|s3url|key|url|downloadurl|signedurl|attachment|attachments|bucket|path)$/i;

export function stripFileReferences(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripFileReferences);
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FILE_KEY_PATTERN.test(k)) continue;
      out[k] = stripFileReferences(v);
    }
    return out;
  }
  return value;
}

/** Fake team members get a per-sandbox address so no User row is shared between sandboxes. */
export function sandboxFakeEmail(templateEmail: string, suffix: string): string {
  const local = (templateEmail.split('@')[0] ?? 'member').replace(/\.template$/, '');
  return `${local}.${suffix}@${DEMO_EMAIL_DOMAIN}`;
}

function json(value: unknown): Prisma.InputJsonValue {
  return (value ?? {}) as Prisma.InputJsonValue;
}

export function buildSandboxPlan(snapshot: TemplateSnapshot, opts: SandboxPlanOptions): SandboxPlan {
  const newId = opts.newId ?? defaultNewId;
  const organizationId = newId('org');
  const suffix = organizationId.slice(-8);

  // Shift every date by the template's age, so relative timelines survive.
  const offset = opts.now.getTime() - snapshot.org.createdAt.getTime();
  const shift = (d: Date | null | undefined): Date | null => (d ? new Date(d.getTime() + offset) : null);
  const shiftReq = (d: Date): Date => new Date(d.getTime() + offset);

  const remap = (map: Map<string, string>, id: string | null | undefined, what: string): string | null => {
    if (!id) return null;
    const mapped = map.get(id);
    if (!mapped) throw new Error(`demo clone: ${what} ${id} not found in template snapshot`);
    return mapped;
  };
  const remapReq = (map: Map<string, string>, id: string, what: string): string =>
    remap(map, id, what) as string;
  // Optional references whose target may be outside the snapshot: drop them.
  const remapSoft = (map: Map<string, string>, id: string | null | undefined): string | null =>
    (id && map.get(id)) || null;

  const memberMap = new Map<string, string>();
  const users: Prisma.UserCreateManyInput[] = [];
  const members: Prisma.MemberCreateManyInput[] = [];

  const ownerMemberId = newId('mem');
  members.push({
    id: ownerMemberId,
    organizationId,
    userId: opts.ownerUserId,
    role: 'owner',
    department: 'admin',
    jobTitle: 'Compliance Lead',
  });

  for (const m of snapshot.members) {
    const userId = newId('usr');
    const memberId = newId('mem');
    users.push({
      id: userId,
      name: m.user.name,
      email: sandboxFakeEmail(m.user.email, suffix),
      emailVerified: true,
      emailNotificationsUnsubscribed: true,
    });
    // Never copy an owner role onto a fake member: the visitor is the owner.
    const role = m.role
      .split(',')
      .map((r) => r.trim())
      .filter((r) => r && r !== 'owner')
      .join(',') || 'admin';
    members.push({
      id: memberId,
      organizationId,
      userId,
      role,
      department: m.department as Prisma.MemberCreateManyInput['department'],
      jobTitle: m.jobTitle,
    });
    memberMap.set(m.id, memberId);
  }

  const organization: Prisma.OrganizationUncheckedCreateInput = {
    id: organizationId,
    name: snapshot.org.name,
    slug: `demo-${suffix}-${newId('s').slice(-6)}`,
    website: snapshot.org.website,
    // `enterprise` with no trialEndsAt keeps the sandbox outside every
    // trial/card wall and trial cron; isDemo is what the guards key on.
    plan: 'enterprise',
    hasAccess: true,
    onboardingCompleted: true,
    trialEndsAt: null,
    isDemo: true,
    demoExpiresAt: opts.expiresAt,
    locale: snapshot.org.locale,
    policyLanguage: snapshot.org.policyLanguage,
    employeeCount: snapshot.org.employeeCount,
    identityProvider: snapshot.org.identityProvider,
    evidenceApprovalEnabled: snapshot.org.evidenceApprovalEnabled,
    advancedModeEnabled: snapshot.org.advancedModeEnabled,
    metadata: JSON.stringify({ demoSandbox: true, demoLeadEmail: opts.leadEmail, templateId: snapshot.org.id }),
    adminNotes: `Demo sandbox for ${opts.leadEmail}`,
  };

  const onboarding: Prisma.OnboardingCreateManyInput = {
    organizationId,
    policies: true,
    employees: true,
    vendors: true,
    integrations: true,
    risk: true,
    team: true,
    tasks: true,
    callBooked: false,
    triggerJobCompleted: true,
  };

  const context = snapshot.context.map((c) => ({
    id: newId('ctx'),
    organizationId,
    question: c.question,
    answer: c.answer,
    tags: c.tags,
  }));

  const fiMap = new Map<string, string>();
  const frameworkInstances = snapshot.frameworkInstances.map((fi) => {
    const id = newId('frm');
    fiMap.set(fi.id, id);
    return { id, organizationId, frameworkId: fi.frameworkId };
  });

  const controlMap = new Map<string, string>();
  const controls = snapshot.controls.map((c) => {
    const id = newId('ctl');
    controlMap.set(c.id, id);
    return {
      id,
      organizationId,
      name: c.name,
      description: c.description,
      controlTemplateId: c.controlTemplateId,
      lastReviewDate: shift(c.lastReviewDate),
      nextReviewDate: shift(c.nextReviewDate),
    };
  });

  const policyMap = new Map<string, string>();
  const policies = snapshot.policies.map((p) => {
    const id = newId('pol');
    policyMap.set(p.id, id);
    return {
      id,
      organizationId,
      name: p.name,
      description: p.description,
      status: p.status as Prisma.PolicyCreateManyInput['status'],
      content: p.content as Prisma.InputJsonValue[],
      draftContent: p.draftContent as Prisma.InputJsonValue[],
      frequency: p.frequency as Prisma.PolicyCreateManyInput['frequency'],
      department: p.department as Prisma.PolicyCreateManyInput['department'],
      isRequiredToSign: p.isRequiredToSign,
      signedBy: [],
      reviewDate: shift(p.reviewDate),
      displayFormat: 'EDITOR' as const,
      pdfUrl: null,
      visibility: p.visibility as Prisma.PolicyCreateManyInput['visibility'],
      visibleToDepartments: p.visibleToDepartments as Prisma.PolicyCreateManyInput['visibleToDepartments'],
      lastPublishedAt: shift(p.lastPublishedAt),
      currentVersion: p.currentVersion,
      assigneeId: remapSoft(memberMap, p.assigneeId),
      approverId: remapSoft(memberMap, p.approverId),
      policyTemplateId: p.policyTemplateId,
    };
  });

  const policyVersions = snapshot.policyVersions.map((v) => ({
    id: newId('pv'),
    policyId: remapReq(policyMap, v.policyId, 'policy'),
    version: v.version,
    content: v.content as Prisma.InputJsonValue[],
    changelog: v.changelog,
    publishedBy: remapSoft(memberMap, v.publishedBy),
    createdAt: shiftReq(v.createdAt),
  }));

  const taskMap = new Map<string, string>();
  const tasks = snapshot.tasks.map((t) => {
    const id = newId('tsk');
    taskMap.set(t.id, id);
    return {
      id,
      organizationId,
      title: t.title,
      description: t.description,
      status: t.status as Prisma.TaskCreateManyInput['status'],
      automationStatus: t.automationStatus as Prisma.TaskCreateManyInput['automationStatus'],
      requiresEvidence: t.requiresEvidence,
      frequency: t.frequency as Prisma.TaskCreateManyInput['frequency'],
      department: t.department as Prisma.TaskCreateManyInput['department'],
      order: t.order,
      lastCompletedAt: shift(t.lastCompletedAt),
      reviewDate: shift(t.reviewDate),
      approvedAt: shift(t.approvedAt),
      previousStatus: t.previousStatus as Prisma.TaskCreateManyInput['previousStatus'],
      assigneeId: remapSoft(memberMap, t.assigneeId),
      approverId: remapSoft(memberMap, t.approverId),
      taskTemplateId: t.taskTemplateId,
      // Scheduled integration checks never run for sandboxes (billable filter
      // excludes isDemo), but keep the timestamp looking fresh.
      integrationLastRunAt: opts.now,
    };
  });

  const reqMapMap = new Map<string, string>();
  const requirementMaps = snapshot.requirementMaps.map((rm) => {
    const id = newId('req');
    reqMapMap.set(rm.id, id);
    return {
      id,
      requirementId: rm.requirementId, // global framework requirement, shared
      controlId: remapReq(controlMap, rm.controlId, 'control'),
      frameworkInstanceId: remapReq(fiMap, rm.frameworkInstanceId, 'framework instance'),
    };
  });

  const riskMap = new Map<string, string>();
  const risks = snapshot.risks.map((r) => {
    const id = newId('rsk');
    riskMap.set(r.id, id);
    return {
      id,
      organizationId,
      title: r.title,
      description: r.description,
      category: r.category as Prisma.RiskCreateManyInput['category'],
      department: r.department as Prisma.RiskCreateManyInput['department'],
      status: r.status as Prisma.RiskCreateManyInput['status'],
      likelihood: r.likelihood as Prisma.RiskCreateManyInput['likelihood'],
      impact: r.impact as Prisma.RiskCreateManyInput['impact'],
      residualLikelihood: r.residualLikelihood as Prisma.RiskCreateManyInput['residualLikelihood'],
      residualImpact: r.residualImpact as Prisma.RiskCreateManyInput['residualImpact'],
      treatmentStrategy: r.treatmentStrategy as Prisma.RiskCreateManyInput['treatmentStrategy'],
      treatmentStrategyDescription: r.treatmentStrategyDescription,
      assigneeId: remapSoft(memberMap, r.assigneeId),
    };
  });

  const vendorMap = new Map<string, string>();
  const vendorContacts: Prisma.VendorContactCreateManyInput[] = [];
  const vendors = snapshot.vendors.map((v) => {
    const id = newId('vnd');
    vendorMap.set(v.id, id);
    for (const c of v.contacts) {
      vendorContacts.push({ id: newId('vct'), vendorId: id, name: c.name, email: c.email, phone: c.phone });
    }
    const data = { ...v.data } as Record<string, unknown>;
    for (const k of ['contractStartDate', 'contractEndDate']) {
      if (data[k] instanceof Date) data[k] = shift(data[k] as Date);
    }
    return {
      ...(data as Omit<Prisma.VendorCreateManyInput, 'id' | 'organizationId'>),
      id,
      organizationId,
      assigneeId: remapSoft(memberMap, v.assigneeId),
    } as Prisma.VendorCreateManyInput;
  });

  const evidenceMap = new Map<string, string>();
  const evidenceSubmissions = snapshot.evidenceSubmissions.map((e) => {
    const id = newId('es');
    evidenceMap.set(e.id, id);
    return {
      id,
      organizationId,
      formType: e.formType as Prisma.EvidenceSubmissionCreateManyInput['formType'],
      status: e.status as Prisma.EvidenceSubmissionCreateManyInput['status'],
      data: json(stripFileReferences(e.data)),
      category: e.category as Prisma.EvidenceSubmissionCreateManyInput['category'],
      validUntil: shift(e.validUntil),
      submittedAt: shiftReq(e.submittedAt),
      reviewedAt: shift(e.reviewedAt),
      submittedById: remapSoft(memberMap, e.submittedById) ?? ownerMemberId,
      reviewedById: remapSoft(memberMap, e.reviewedById),
    };
  });

  const evidenceLinks = snapshot.evidenceLinks.map((l) => ({
    id: newId('evl'),
    organizationId,
    evidenceSubmissionId: remapReq(evidenceMap, l.evidenceSubmissionId, 'evidence submission'),
    controlId: remapReq(controlMap, l.controlId, 'control'),
    requirementMapId: remapSoft(reqMapMap, l.requirementMapId),
    note: l.note,
    linkedById: remapSoft(memberMap, l.linkedById) ?? ownerMemberId,
  }));

  const findings = snapshot.findings.map((f) => ({
    id: newId('fnd'),
    organizationId,
    type: f.type as Prisma.FindingCreateManyInput['type'],
    status: f.status as Prisma.FindingCreateManyInput['status'],
    severity: f.severity as Prisma.FindingCreateManyInput['severity'],
    content: f.content,
    revisionNote: f.revisionNote,
    dueDate: shift(f.dueDate),
    taskId: remapSoft(taskMap, f.taskId),
    evidenceSubmissionId: remapSoft(evidenceMap, f.evidenceSubmissionId),
    createdById: remapSoft(memberMap, f.createdById) ?? ownerMemberId,
  }));

  const connectionMap = new Map<string, string>();
  const connections = snapshot.connections.map((c) => {
    const id = newId('icn');
    connectionMap.set(c.id, id);
    const meta = c.metadata && typeof c.metadata === 'object' ? (c.metadata as Record<string, unknown>) : {};
    return {
      id,
      organizationId,
      providerId: c.providerId,
      status: 'active' as const,
      authStrategy: c.authStrategy,
      activeCredentialVersionId: null,
      lastSyncAt: shift(c.lastSyncAt),
      nextSyncAt: null,
      syncCadence: null,
      errorMessage: null,
      variables: undefined,
      metadata: json({ ...meta, demo: true, readOnly: true }),
    };
  });

  const checkResults: Prisma.IntegrationCheckResultCreateManyInput[] = [];
  const checkRuns = snapshot.checkRuns.map((r) => {
    const id = newId('icr');
    for (const res of r.results) {
      checkResults.push({
        id: newId('icx'),
        checkRunId: id,
        passed: res.passed,
        resourceType: res.resourceType,
        resourceId: res.resourceId,
        title: res.title,
        description: res.description,
        severity: res.severity as Prisma.IntegrationCheckResultCreateManyInput['severity'],
        remediation: res.remediation,
        evidence: res.evidence === null || res.evidence === undefined ? undefined : json(stripFileReferences(res.evidence)),
        collectedAt: shiftReq(res.collectedAt),
      });
    }
    return {
      id,
      connectionId: remapReq(connectionMap, r.connectionId, 'integration connection'),
      taskId: remapSoft(taskMap, r.taskId),
      checkId: r.checkId,
      checkName: r.checkName,
      status: r.status as Prisma.IntegrationCheckRunCreateManyInput['status'],
      failureClass: r.failureClass as Prisma.IntegrationCheckRunCreateManyInput['failureClass'],
      startedAt: shift(r.startedAt),
      completedAt: shift(r.completedAt),
      durationMs: r.durationMs,
      totalChecked: r.totalChecked,
      passedCount: r.passedCount,
      failedCount: r.failedCount,
    };
  });

  const pairs = (list: Array<[string, string]>, a: Map<string, string>, b: Map<string, string>) =>
    list
      .map(([x, y]) => [a.get(x), b.get(y)] as const)
      .filter((p): p is readonly [string, string] => !!p[0] && !!p[1])
      .map(([x, y]) => [x, y] as [string, string]);

  const joins = {
    controlPolicy: pairs(snapshot.joins.controlPolicy, controlMap, policyMap),
    controlTask: pairs(snapshot.joins.controlTask, controlMap, taskMap),
    controlVendor: pairs(snapshot.joins.controlVendor, controlMap, vendorMap),
    riskTask: pairs(snapshot.joins.riskTask, riskMap, taskMap),
    taskVendor: pairs(snapshot.joins.taskVendor, taskMap, vendorMap),
  };

  return {
    organizationId,
    ownerMemberId,
    organization,
    users,
    members,
    onboarding,
    context,
    frameworkInstances,
    controls,
    policies,
    policyVersions,
    tasks,
    requirementMaps,
    risks,
    vendors,
    vendorContacts,
    findings,
    connections,
    checkRuns,
    checkResults,
    evidenceSubmissions,
    evidenceLinks,
    joins,
  };
}

// ─── DB I/O ───────────────────────────────────────────────────

/** Minimal transaction client surface used here. */
export type CloneTx = Prisma.TransactionClient;

const VENDOR_SCALARS = [
  'name',
  'description',
  'category',
  'status',
  'inherentProbability',
  'inherentImpact',
  'residualProbability',
  'residualImpact',
  'website',
  'criticality',
  'contractStartDate',
  'contractEndDate',
  'servicesProvided',
  'dataProcessingCountry',
  'hasSubOutsourcing',
  'subOutsourcingDetails',
  'exitStrategyStatus',
  'hasAuditRights',
  'providerCountry',
  'leiCode',
  'isSubProcessor',
] as const;

async function joinPairs(tx: CloneTx, table: string, aIds: string[]): Promise<Array<[string, string]>> {
  if (aIds.length === 0) return [];
  // Table names are constants from this file, never user input.
  const rows = await tx.$queryRawUnsafe<Array<{ A: string; B: string }>>(
    `SELECT "A", "B" FROM "${table}" WHERE "A" = ANY($1::text[])`,
    aIds,
  );
  return rows.map((r) => [r.A, r.B]);
}

export async function loadTemplateSnapshot(tx: CloneTx, templateOrgId: string): Promise<TemplateSnapshot> {
  const orgId = templateOrgId;
  const org = await tx.organization.findUniqueOrThrow({
    where: { id: orgId },
    select: {
      id: true,
      name: true,
      website: true,
      createdAt: true,
      locale: true,
      policyLanguage: true,
      employeeCount: true,
      identityProvider: true,
      evidenceApprovalEnabled: true,
      advancedModeEnabled: true,
      isDemo: true,
    },
  });
  if (!org.isDemo) throw new Error(`demo clone: template ${orgId} is not flagged isDemo`);

  // Explicit deletedAt/archivedAt: null so the soft-delete extension is
  // irrelevant and archived rows are never copied.
  const live = { deletedAt: null, archivedAt: null } as const;

  const [
    onboarding,
    context,
    members,
    frameworkInstances,
    controls,
    policies,
    tasks,
    risks,
    vendors,
    connections,
    evidenceSubmissions,
  ] = await Promise.all([
    tx.onboarding.findUnique({ where: { organizationId: orgId } }),
    tx.context.findMany({ where: { organizationId: orgId }, select: { question: true, answer: true, tags: true } }),
    tx.member.findMany({
      where: { organizationId: orgId, deactivated: false },
      select: { id: true, role: true, department: true, jobTitle: true, user: { select: { name: true, email: true } } },
    }),
    tx.frameworkInstance.findMany({ where: { organizationId: orgId, deletedAt: null }, select: { id: true, frameworkId: true } }),
    tx.control.findMany({
      where: { organizationId: orgId, ...live },
      select: { id: true, name: true, description: true, controlTemplateId: true, lastReviewDate: true, nextReviewDate: true },
    }),
    tx.policy.findMany({
      where: { organizationId: orgId, ...live, isArchived: false },
      select: {
        id: true, name: true, description: true, status: true, content: true, draftContent: true, frequency: true,
        department: true, isRequiredToSign: true, reviewDate: true, visibility: true, visibleToDepartments: true,
        lastPublishedAt: true, currentVersion: true, assigneeId: true, approverId: true, policyTemplateId: true,
      },
    }),
    tx.task.findMany({
      where: { organizationId: orgId, ...live },
      select: {
        id: true, title: true, description: true, status: true, automationStatus: true, requiresEvidence: true,
        frequency: true, department: true, order: true, lastCompletedAt: true, reviewDate: true, approvedAt: true,
        previousStatus: true, assigneeId: true, approverId: true, taskTemplateId: true,
      },
    }),
    tx.risk.findMany({ where: { organizationId: orgId, status: { not: 'archived' } } }),
    tx.vendor.findMany({ where: { organizationId: orgId }, include: { contacts: true } }),
    tx.integrationConnection.findMany({
      where: { organizationId: orgId },
      select: { id: true, providerId: true, status: true, authStrategy: true, metadata: true, lastSyncAt: true },
    }),
    tx.evidenceSubmission.findMany({
      where: { organizationId: orgId },
      select: {
        id: true, formType: true, status: true, data: true, category: true, validUntil: true, submittedAt: true,
        reviewedAt: true, submittedById: true, reviewedById: true,
      },
    }),
  ]);

  const controlIds = controls.map((c) => c.id);
  const policyIds = policies.map((p) => p.id);
  const taskIds = tasks.map((t) => t.id);
  const riskIds = risks.map((r) => r.id);
  const connectionIds = connections.map((c) => c.id);
  const fiIds = frameworkInstances.map((f) => f.id);

  const [requirementMaps, policyVersions, findings, checkRuns, evidenceLinks, controlPolicy, controlTask, controlVendor, riskTask, taskVendor] =
    await Promise.all([
      tx.requirementMap.findMany({
        where: { controlId: { in: controlIds }, frameworkInstanceId: { in: fiIds }, archivedAt: null },
        select: { id: true, controlId: true, requirementId: true, frameworkInstanceId: true },
      }),
      tx.policyVersion.findMany({
        where: { policyId: { in: policyIds } },
        select: { policyId: true, version: true, content: true, changelog: true, publishedBy: true, createdAt: true },
      }),
      tx.finding.findMany({
        where: { organizationId: orgId, testRunId: null, cloudPostureScanId: null },
        select: {
          type: true, status: true, severity: true, content: true, revisionNote: true, dueDate: true, taskId: true,
          evidenceSubmissionId: true, createdById: true,
        },
      }),
      tx.integrationCheckRun.findMany({
        where: { connectionId: { in: connectionIds } },
        include: { results: true },
      }),
      tx.evidenceLink.findMany({
        where: { organizationId: orgId },
        select: { evidenceSubmissionId: true, controlId: true, requirementMapId: true, note: true, linkedById: true },
      }),
      joinPairs(tx, '_ControlToPolicy', controlIds),
      joinPairs(tx, '_ControlToTask', controlIds),
      joinPairs(tx, '_ControlToVendor', controlIds),
      joinPairs(tx, '_RiskToTask', riskIds),
      joinPairs(tx, '_TaskToVendor', taskIds),
    ]);

  const policySet = new Set(policyIds);
  const taskSet = new Set(taskIds);
  const controlSet = new Set(controlIds);

  return {
    org,
    onboarding: onboarding as Record<string, unknown> | null,
    context,
    members: members.map((m) => ({ ...m, department: String(m.department) })),
    frameworkInstances,
    controls,
    policies: policies.map((p) => ({ ...p, content: p.content as unknown[], draftContent: p.draftContent as unknown[] })),
    policyVersions: policyVersions.map((v) => ({ ...v, content: v.content as unknown[] })),
    tasks,
    requirementMaps,
    risks,
    vendors: vendors.map((v) => {
      const data: Record<string, unknown> = {};
      for (const k of VENDOR_SCALARS) data[k] = (v as Record<string, unknown>)[k];
      return {
        id: v.id,
        data,
        assigneeId: v.assigneeId,
        contacts: v.contacts.map((c) => ({ name: c.name, email: c.email, phone: c.phone })),
      };
    }),
    findings,
    joins: {
      controlPolicy: controlPolicy.filter(([, b]) => policySet.has(b)),
      controlTask: controlTask.filter(([, b]) => taskSet.has(b)),
      controlVendor,
      riskTask: riskTask.filter(([, b]) => taskSet.has(b)),
      taskVendor: taskVendor.filter(([a]) => taskSet.has(a)),
    },
    connections,
    checkRuns: checkRuns.map((r) => ({
      id: r.id,
      connectionId: r.connectionId,
      taskId: r.taskId,
      checkId: r.checkId,
      checkName: r.checkName,
      status: r.status,
      failureClass: r.failureClass,
      startedAt: r.startedAt,
      completedAt: r.completedAt,
      durationMs: r.durationMs,
      totalChecked: r.totalChecked,
      passedCount: r.passedCount,
      failedCount: r.failedCount,
      results: r.results.map((x) => ({
        passed: x.passed,
        resourceType: x.resourceType,
        resourceId: x.resourceId,
        title: x.title,
        description: x.description,
        severity: x.severity,
        remediation: x.remediation,
        evidence: x.evidence,
        collectedAt: x.collectedAt,
      })),
    })),
    evidenceSubmissions,
    evidenceLinks: evidenceLinks.filter((l) => controlSet.has(l.controlId)),
  };
}

async function insertPairs(tx: CloneTx, table: string, pairs: Array<[string, string]>): Promise<void> {
  if (pairs.length === 0) return;
  await tx.$executeRawUnsafe(
    `INSERT INTO "${table}" ("A", "B") SELECT * FROM unnest($1::text[], $2::text[]) ON CONFLICT DO NOTHING`,
    pairs.map((p) => p[0]),
    pairs.map((p) => p[1]),
  );
}

/** Write the plan. Order follows the foreign keys. Call inside a transaction. */
export async function writeSandboxPlan(tx: CloneTx, plan: SandboxPlan): Promise<void> {
  await tx.organization.create({ data: plan.organization });
  if (plan.users.length) await tx.user.createMany({ data: plan.users });
  await tx.member.createMany({ data: plan.members });
  await tx.onboarding.createMany({ data: [plan.onboarding] });
  if (plan.context.length) await tx.context.createMany({ data: plan.context });
  if (plan.frameworkInstances.length) await tx.frameworkInstance.createMany({ data: plan.frameworkInstances });
  if (plan.controls.length) await tx.control.createMany({ data: plan.controls });
  if (plan.policies.length) await tx.policy.createMany({ data: plan.policies });
  if (plan.policyVersions.length) await tx.policyVersion.createMany({ data: plan.policyVersions });
  if (plan.tasks.length) await tx.task.createMany({ data: plan.tasks });
  if (plan.requirementMaps.length) await tx.requirementMap.createMany({ data: plan.requirementMaps });
  if (plan.risks.length) await tx.risk.createMany({ data: plan.risks });
  if (plan.vendors.length) await tx.vendor.createMany({ data: plan.vendors });
  if (plan.vendorContacts.length) await tx.vendorContact.createMany({ data: plan.vendorContacts });
  if (plan.evidenceSubmissions.length) await tx.evidenceSubmission.createMany({ data: plan.evidenceSubmissions });
  if (plan.evidenceLinks.length) await tx.evidenceLink.createMany({ data: plan.evidenceLinks });
  if (plan.findings.length) await tx.finding.createMany({ data: plan.findings });
  if (plan.connections.length) await tx.integrationConnection.createMany({ data: plan.connections });
  if (plan.checkRuns.length) await tx.integrationCheckRun.createMany({ data: plan.checkRuns });
  if (plan.checkResults.length) await tx.integrationCheckResult.createMany({ data: plan.checkResults });

  await insertPairs(tx, '_ControlToPolicy', plan.joins.controlPolicy);
  await insertPairs(tx, '_ControlToTask', plan.joins.controlTask);
  await insertPairs(tx, '_ControlToVendor', plan.joins.controlVendor);
  await insertPairs(tx, '_RiskToTask', plan.joins.riskTask);
  await insertPairs(tx, '_TaskToVendor', plan.joins.taskVendor);
}
