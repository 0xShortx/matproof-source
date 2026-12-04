import { Injectable } from '@nestjs/common';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { db } from '@db';
import { CommentsService } from '../comments/comments.service';
import { EvidenceLinksService } from '../evidence-links/evidence-links.service';
import { TasksService } from '../tasks/tasks.service';
import { registerDetailTools } from './tools/reads-detail';
import { errorJson, json, page, pageSchema, paged } from './tools/shared';
import { registerWriteTools } from './tools/writes';

/**
 * Context handed to every tool handler. Resolved by the controller from the
 * authenticated request (HybridAuthGuard). `organizationId` is the ONLY source
 * of tenancy — tool arguments never carry an org id, and any org id in args is
 * ignored. This is what keeps the MCP surface single-tenant per API key.
 *
 * v2 (not built): a multi-org OAuth flow would resolve `organizationId` from an
 * `mcpOrgBinding` picker instead of directly from the API key. See
 * plan-upstream-mcp-2026-07-15.md §7.
 */
export interface McpToolContext {
  organizationId: string;
  scopes: string[];
  /** Real user id — populated only under per-user OAuth (v2 Slice 2). */
  userId?: string;
  /** Real member id — populated only under per-user OAuth (v2 Slice 2). */
  memberId?: string;
}

const SERVER_NAME = 'matproof';
const SERVER_VERSION = '1.0.0';

/**
 * Builds a fresh, curated MCP server scoped to a single organization. Called
 * once per POST /v1/mcp (stateless transport), so the org binding can never
 * leak across requests.
 *
 * Eleven tools: eight reads here, plus three scope-gated writes registered by
 * `registerWriteTools`. Every DB query is filtered by `ctx.organizationId`.
 * The set is hand-picked for what an agent has a reason to call. It is not
 * generated from the REST surface (663 routes) and must not grow into a mirror
 * of it: a tool set a model cannot hold in its head is worse than no tools.
 *
 * Every list tool is paged. An organization with hundreds of controls or, on
 * DORA, 269 requirements would otherwise return one response big enough to
 * fill the caller's context window.
 */
/**
 * Handed to the client at initialize, and put in front of the model before it
 * calls anything. Without it a model sees fifteen tool names and guesses the
 * order. The rules below are the ones that cost a user real time when a model
 * gets them wrong: inventing a score, closing a task that needs evidence, or
 * claiming a policy covers something nobody read.
 */
const SERVER_INSTRUCTIONS = `Matproof is a compliance management platform. These tools read and
update one organisation's compliance programme. The organisation comes from the credential you
connected with; there is no organisation argument, and ids from another organisation report as
not found.

Where to start:
- "How are we doing" questions: get_compliance_status. Never estimate a score yourself. The
  number it returns is the number the customer sees in the app.
- "What is left to do": list_tasks with a status filter, then get_task before you act on one.
- "Why is this failing": get_control. It returns the requirements, policies, tasks and evidence
  attached to a control in one call, which is the whole picture for that control.
- "What does our policy say": list_policies to find it, then get_policy for the text. Quote the
  text. Do not summarise a policy you have not read.
- "What proof do we hold": list_evidence.

Rules that matter:
- A task with requiresEvidence true cannot be set to done until an attachment exists. Call
  get_task first and say so, rather than calling update_task_status and reporting a failure.
- link_evidence needs an evidenceSubmissionId. Get it from list_evidence.
- Write tools need scopes on the credential. If a write tool is missing from tools/list, the
  credential cannot make that change; say so instead of looking for another route.
- Every list tool is paged at 100 rows by default. When hasMore is true, either fetch the next
  page or tell the user the answer covers the first N rows. Do not present a first page as the
  whole set.
- Matproof does not audit or certify anyone. If the user needs an audit or a certificate, an
  independent accredited body does that.`;

@Injectable()
export class McpService {
  constructor(
    private readonly tasksService: TasksService,
    private readonly commentsService: CommentsService,
    private readonly evidenceLinksService: EvidenceLinksService,
  ) {}

  buildServer(ctx: McpToolContext): McpServer {
    const server = new McpServer(
      {
        name: SERVER_NAME,
        version: SERVER_VERSION,
      },
      { instructions: SERVER_INSTRUCTIONS },
    );

    const org = ctx.organizationId;

    // ---- list_frameworks -------------------------------------------------
    server.registerTool(
      'list_frameworks',
      {
        title: 'List frameworks',
        description:
          "List the compliance frameworks enabled for the caller's organization, with their pinned version.",
        inputSchema: {},
      },
      async () => {
        const instances = await db.frameworkInstance.findMany({
          where: { organizationId: org, deletedAt: null },
          select: {
            id: true,
            framework: {
              select: { name: true, version: true, jurisdiction: true },
            },
            currentVersion: { select: { version: true } },
          },
        });
        const frameworks = instances.map((i) => ({
          id: i.id,
          name: i.framework.name,
          version: i.framework.version,
          jurisdiction: i.framework.jurisdiction ?? null,
          pinnedVersion: i.currentVersion?.version ?? null,
        }));
        return json({ count: frameworks.length, frameworks });
      },
    );

    // ---- get_framework_requirements -------------------------------------
    server.registerTool(
      'get_framework_requirements',
      {
        title: 'Get framework requirements',
        description:
          'Get the requirements of one framework and the controls linked to each. Pass the framework id returned by list_frameworks (a FrameworkInstance id).' +
          ' Paged: 100 rows by default, 500 at most. Follow nextOffset for the rest.',
        inputSchema: {
          frameworkId: z
            .string()
            .describe(
              'Framework id from list_frameworks (FrameworkInstance id)',
            ),
          ...pageSchema,
        },
      },
      async ({ frameworkId, ...rest }) => {
        const p = page(rest);
        const instance = await db.frameworkInstance.findUnique({
          where: { id: frameworkId },
          select: { organizationId: true, frameworkId: true },
        });
        // Anti-leak: reject anything not owned by the caller's org, and never
        // reveal existence of other orgs' instances.
        if (!instance || instance.organizationId !== org) {
          return errorJson('Framework not found');
        }

        // Page the requirements first, then fetch only the control links that
        // belong to the page. DORA carries 269 requirements in production, so
        // reading the whole set plus every map was one response big enough to
        // crowd out whatever the caller was actually doing.
        const rows = await db.frameworkEditorRequirement.findMany({
          where: { frameworkId: instance.frameworkId },
          select: {
            id: true,
            name: true,
            identifier: true,
            module: true,
            description: true,
          },
          orderBy: [{ sortOrder: 'asc' }, { identifier: 'asc' }],
          take: p.take,
          skip: p.skip,
        });
        const { items: requirements, meta } = paged(rows, p);

        const maps = await db.requirementMap.findMany({
          where: {
            frameworkInstanceId: frameworkId,
            archivedAt: null,
            requirementId: { in: requirements.map((r) => r.id) },
          },
          select: {
            requirementId: true,
            control: { select: { id: true, name: true } },
          },
        });

        const controlsByRequirement = new Map<
          string,
          { id: string; name: string }[]
        >();
        for (const m of maps) {
          const arr = controlsByRequirement.get(m.requirementId) ?? [];
          arr.push({ id: m.control.id, name: m.control.name });
          controlsByRequirement.set(m.requirementId, arr);
        }

        return json({
          frameworkId,
          ...meta,
          requirements: requirements.map((r) => ({
            id: r.id,
            identifier: r.identifier,
            name: r.name,
            module: r.module ?? null,
            description: r.description,
            linkedControls: controlsByRequirement.get(r.id) ?? [],
          })),
        });
      },
    );

    // ---- list_controls ---------------------------------------------------
    server.registerTool(
      'list_controls',
      {
        title: 'List controls',
        description:
          "List the controls in the caller's organization with their review dates." +
          ' Paged: 100 rows by default, 500 at most. Follow nextOffset for the rest.',
        inputSchema: { ...pageSchema },
      },
      async (args) => {
        const p = page(args);
        const rows = await db.control.findMany({
          where: { organizationId: org, deletedAt: null, archivedAt: null },
          select: {
            id: true,
            name: true,
            description: true,
            lastReviewDate: true,
            nextReviewDate: true,
          },
          orderBy: { name: 'asc' },
          take: p.take,
          skip: p.skip,
        });
        const { items: controls, meta } = paged(rows, p);
        return json({
          ...meta,
          controls: controls.map((c) => ({
            id: c.id,
            name: c.name,
            description: c.description,
            lastReviewDate: c.lastReviewDate,
            nextReviewDate: c.nextReviewDate,
          })),
        });
      },
    );

    // ---- list_policies ---------------------------------------------------
    server.registerTool(
      'list_policies',
      {
        title: 'List policies',
        description:
          "List the policies in the caller's organization with their publish status and version." +
          ' Paged: 100 rows by default, 500 at most. Follow nextOffset for the rest.',
        inputSchema: { ...pageSchema },
      },
      async (args) => {
        const p = page(args);
        const rows = await db.policy.findMany({
          where: {
            organizationId: org,
            deletedAt: null,
            archivedAt: null,
            isArchived: false,
          },
          select: {
            id: true,
            name: true,
            status: true,
            currentVersion: true,
            lastPublishedAt: true,
            reviewDate: true,
          },
          orderBy: { name: 'asc' },
          take: p.take,
          skip: p.skip,
        });
        const { items: policies, meta } = paged(rows, p);
        return json({
          ...meta,
          policies: policies.map((policy) => ({
            id: policy.id,
            name: policy.name,
            status: policy.status,
            version: policy.currentVersion,
            lastPublishedAt: policy.lastPublishedAt,
            reviewDate: policy.reviewDate,
          })),
        });
      },
    );

    // ---- list_tasks ------------------------------------------------------
    server.registerTool(
      'list_tasks',
      {
        title: 'List tasks',
        description:
          "List the tasks in the caller's organization, optionally filtered by status." +
          ' Paged: 100 rows by default, 500 at most. Follow nextOffset for the rest.',
        inputSchema: {
          status: z
            .enum([
              'todo',
              'in_progress',
              'in_review',
              'done',
              'not_relevant',
              'failed',
            ])
            .optional()
            .describe('Optional task status filter'),
          ...pageSchema,
        },
      },
      async ({ status, ...rest }) => {
        const p = page(rest);
        const rows = await db.task.findMany({
          where: {
            organizationId: org,
            deletedAt: null,
            archivedAt: null,
            ...(status ? { status } : {}),
          },
          select: {
            id: true,
            title: true,
            status: true,
            frequency: true,
            department: true,
            assigneeId: true,
            reviewDate: true,
          },
          orderBy: { order: 'asc' },
          take: p.take,
          skip: p.skip,
        });
        const { items: tasks, meta } = paged(rows, p);
        return json({
          ...meta,
          tasks: tasks.map((t) => ({
            id: t.id,
            title: t.title,
            status: t.status,
            frequency: t.frequency,
            department: t.department,
            assigneeId: t.assigneeId,
            reviewDate: t.reviewDate,
          })),
        });
      },
    );

    // ---- list_vendors ----------------------------------------------------
    server.registerTool(
      'list_vendors',
      {
        title: 'List vendors',
        description:
          "List the vendors in the caller's organization with assessment status and DORA criticality." +
          ' Paged: 100 rows by default, 500 at most. Follow nextOffset for the rest.',
        inputSchema: { ...pageSchema },
      },
      async (args) => {
        const p = page(args);
        const rows = await db.vendor.findMany({
          where: { organizationId: org },
          select: {
            id: true,
            name: true,
            category: true,
            status: true,
            criticality: true,
            residualProbability: true,
            residualImpact: true,
          },
          orderBy: { name: 'asc' },
          take: p.take,
          skip: p.skip,
        });
        const { items: vendors, meta } = paged(rows, p);
        return json({
          ...meta,
          vendors: vendors.map((v) => ({
            id: v.id,
            name: v.name,
            category: v.category,
            status: v.status,
            criticality: v.criticality,
            residualProbability: v.residualProbability,
            residualImpact: v.residualImpact,
          })),
        });
      },
    );

    // ---- list_risks ------------------------------------------------------
    server.registerTool(
      'list_risks',
      {
        title: 'List risks',
        description:
          "List the risk register for the caller's organization, optionally filtered by status." +
          ' Paged: 100 rows by default, 500 at most. Follow nextOffset for the rest.',
        inputSchema: {
          status: z
            .enum(['open', 'pending', 'closed', 'archived'])
            .optional()
            .describe('Optional risk status filter'),
          ...pageSchema,
        },
      },
      async ({ status, ...rest }) => {
        const p = page(rest);
        const rows = await db.risk.findMany({
          where: {
            organizationId: org,
            ...(status ? { status } : {}),
          },
          select: {
            id: true,
            title: true,
            category: true,
            status: true,
            likelihood: true,
            impact: true,
            residualLikelihood: true,
            residualImpact: true,
            treatmentStrategy: true,
          },
          orderBy: { createdAt: 'desc' },
          take: p.take,
          skip: p.skip,
        });
        const { items: risks, meta } = paged(rows, p);
        return json({
          ...meta,
          risks: risks.map((r) => ({
            id: r.id,
            title: r.title,
            category: r.category,
            status: r.status,
            likelihood: r.likelihood,
            impact: r.impact,
            residualLikelihood: r.residualLikelihood,
            residualImpact: r.residualImpact,
            treatmentStrategy: r.treatmentStrategy,
          })),
        });
      },
    );

    // ---- get_compliance_status ------------------------------------------
    server.registerTool(
      'get_compliance_status',
      {
        title: 'Get compliance status',
        description:
          "Roll-up of the caller's compliance posture: a score per framework plus an org-wide average. Score mirrors the app dashboard: average of published-policy ratio and done-task ratio across the framework's controls.",
        inputSchema: {},
      },
      async () => {
        const instances = await db.frameworkInstance.findMany({
          where: { organizationId: org, deletedAt: null },
          select: {
            id: true,
            framework: { select: { name: true } },
          },
        });

        const frameworks = await Promise.all(
          instances.map((instance) =>
            computeFrameworkStatus(org, instance.id, instance.framework.name),
          ),
        );

        const scored = frameworks.filter((f) => f.controlsCount > 0);
        const averageComplianceScore =
          scored.length > 0
            ? Math.round(
                scored.reduce((s, f) => s + f.complianceScore, 0) /
                  scored.length,
              )
            : 0;

        return json({
          overall: {
            frameworksCount: frameworks.length,
            averageComplianceScore,
          },
          frameworks,
        });
      },
    );

    // ---- write tools (v2) ------------------------------------------------
    // Org-scoped + scope-gated + audited. Reuse the REST services so tool
    // writes share the exact same guards and audit-chain behaviour.
    registerDetailTools(server, org);
    registerWriteTools(server, ctx, {
      tasks: this.tasksService,
      comments: this.commentsService,
      evidenceLinks: this.evidenceLinksService,
    });

    return server;
  }
}

/**
 * Server-side mirror of computeFrameworkStats
 * (apps/app/.../frameworks/lib/compute.ts): score = round(((publishedPolicy
 * ratio + doneTask ratio) / 2) * 100), computed over the controls linked to the
 * framework instance via RequirementMap. Org-scoped end to end.
 */
async function computeFrameworkStatus(
  organizationId: string,
  frameworkInstanceId: string,
  name: string,
) {
  const maps = await db.requirementMap.findMany({
    where: { frameworkInstanceId, archivedAt: null },
    select: { controlId: true },
  });
  const controlIds = [...new Set(maps.map((m) => m.controlId))];

  const controls =
    controlIds.length > 0
      ? await db.control.findMany({
          where: {
            id: { in: controlIds },
            organizationId,
            deletedAt: null,
            archivedAt: null,
          },
          select: {
            id: true,
            policies: { select: { id: true, status: true } },
            tasks: { select: { id: true, status: true } },
          },
        })
      : [];

  const policyMap = new Map<string, string>();
  const taskMap = new Map<string, string>();
  for (const c of controls) {
    for (const p of c.policies) policyMap.set(p.id, p.status);
    for (const t of c.tasks) taskMap.set(t.id, t.status);
  }

  const totalPolicies = policyMap.size;
  const publishedPolicies = [...policyMap.values()].filter(
    (s) => s === 'published',
  ).length;
  const policyRatio = totalPolicies > 0 ? publishedPolicies / totalPolicies : 0;

  const totalTasks = taskMap.size;
  const doneTasks = [...taskMap.values()].filter(
    (s) => s === 'done' || s === 'not_relevant',
  ).length;
  const taskRatio = totalTasks > 0 ? doneTasks / totalTasks : 1;

  const complianceScore = Math.round(((policyRatio + taskRatio) / 2) * 100);

  return {
    id: frameworkInstanceId,
    name,
    controlsCount: controls.length,
    totalPolicies,
    publishedPolicies,
    totalTasks,
    doneTasks,
    complianceScore,
  };
}
