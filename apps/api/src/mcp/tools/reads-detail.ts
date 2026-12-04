import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { db } from '@db';
import {
  errorJson,
  json,
  page,
  pageSchema,
  paged,
  truncateBody,
} from './shared';

/**
 * The four "look closer" tools.
 *
 * The list tools answer "what is the state". These answer "why", and hand over
 * the text a caller needs to do the work: read a policy, see why a control is
 * failing, find the evidence that exists, and check whether a task can be
 * closed at all.
 *
 * Every query is filtered by the caller's organizationId, and every id that
 * arrives in arguments is checked against it before anything is returned. A
 * record belonging to another organization is reported as not found, never as
 * forbidden, so the tools cannot be used to probe for existence.
 */

/** A TipTap node, as stored in Policy.content. */
interface RichNode {
  type?: string;
  text?: string;
  attrs?: { level?: number };
  content?: RichNode[];
}

/**
 * Flatten TipTap JSON into markdown.
 *
 * Policy bodies are stored as editor nodes. Handing that tree to a model wastes
 * most of the tokens on structure it cannot use. Only the node types the editor
 * actually produces are special-cased; anything else falls through to its
 * children, so an unknown node loses its formatting but never its words.
 */
export function richTextToMarkdown(nodes: unknown): string {
  const lines: string[] = [];

  const textOf = (node: RichNode): string =>
    node.text ?? (node.content ?? []).map(textOf).join('');

  const walk = (node: RichNode, listPrefix?: string): void => {
    switch (node.type) {
      case 'heading': {
        const level = Math.min(Math.max(node.attrs?.level ?? 1, 1), 6);
        lines.push(`${'#'.repeat(level)} ${textOf(node)}`, '');
        return;
      }
      case 'paragraph': {
        const text = textOf(node).trim();
        lines.push(listPrefix ? `${listPrefix}${text}` : text, '');
        return;
      }
      case 'codeBlock':
        lines.push('```', textOf(node), '```', '');
        return;
      case 'blockquote':
        lines.push(
          ...textOf(node)
            .split('\n')
            .map((line) => `> ${line}`),
          '',
        );
        return;
      case 'bulletList':
      case 'orderedList': {
        const ordered = node.type === 'orderedList';
        (node.content ?? []).forEach((item, index) => {
          const prefix = ordered ? `${index + 1}. ` : '- ';
          const text = textOf(item).trim();
          if (text) lines.push(`${prefix}${text}`);
        });
        lines.push('');
        return;
      }
      case 'horizontalRule':
        lines.push('---', '');
        return;
      default: {
        if (node.content) {
          for (const child of node.content) walk(child, listPrefix);
          return;
        }
        const text = textOf(node).trim();
        if (text) lines.push(text, '');
      }
    }
  };

  const roots = Array.isArray(nodes) ? (nodes as RichNode[]) : [];
  for (const root of roots) walk(root);

  return lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function registerDetailTools(server: McpServer, org: string): void {
  // ---- get_policy --------------------------------------------------------
  server.registerTool(
    'get_policy',
    {
      title: 'Get policy',
      description:
        'Read one policy in full, as markdown. Use this to answer a questionnaire, quote a policy, or check what a policy actually says before claiming it covers a requirement. Pass the policy id from list_policies.',
      inputSchema: {
        policyId: z.string().describe('Policy id from list_policies'),
      },
    },
    async ({ policyId }) => {
      const policy = await db.policy.findUnique({
        where: { id: policyId },
        select: {
          id: true,
          organizationId: true,
          name: true,
          description: true,
          status: true,
          content: true,
          currentVersion: true,
          department: true,
          frequency: true,
          reviewDate: true,
          lastPublishedAt: true,
          isRequiredToSign: true,
          deletedAt: true,
        },
      });
      if (!policy || policy.organizationId !== org || policy.deletedAt) {
        return errorJson('Policy not found');
      }

      const body = truncateBody(richTextToMarkdown(policy.content));
      return json({
        id: policy.id,
        name: policy.name,
        description: policy.description,
        status: policy.status,
        version: policy.currentVersion,
        department: policy.department,
        frequency: policy.frequency,
        reviewDate: policy.reviewDate,
        lastPublishedAt: policy.lastPublishedAt,
        requiresSignature: policy.isRequiredToSign,
        contentMarkdown: body.text,
        contentTruncated: body.truncated,
      });
    },
  );

  // ---- get_control -------------------------------------------------------
  server.registerTool(
    'get_control',
    {
      title: 'Get control',
      description:
        'Read one control with everything attached to it: the requirements it maps to, its policies and their publish status, its tasks and their status, and the evidence linked to it. This is the tool that answers "why is this control not satisfied". Pass the control id from list_controls.',
      inputSchema: {
        controlId: z.string().describe('Control id from list_controls'),
      },
    },
    async ({ controlId }) => {
      const control = await db.control.findUnique({
        where: { id: controlId },
        select: {
          id: true,
          organizationId: true,
          name: true,
          description: true,
          lastReviewDate: true,
          nextReviewDate: true,
          deletedAt: true,
          policies: {
            select: {
              id: true,
              name: true,
              status: true,
              lastPublishedAt: true,
            },
          },
          tasks: {
            select: {
              id: true,
              title: true,
              status: true,
              requiresEvidence: true,
              reviewDate: true,
            },
          },
          evidenceLinks: {
            select: {
              id: true,
              evidenceSubmissionId: true,
              requirementMapId: true,
              note: true,
              createdAt: true,
            },
          },
          requirementsMapped: {
            select: {
              id: true,
              requirementId: true,
              frameworkInstanceId: true,
              archivedAt: true,
            },
          },
        },
      });
      if (!control || control.organizationId !== org || control.deletedAt) {
        return errorJson('Control not found');
      }

      const activeMaps = control.requirementsMapped.filter(
        (map) => !map.archivedAt,
      );
      const requirements = activeMaps.length
        ? await db.frameworkEditorRequirement.findMany({
            where: { id: { in: activeMaps.map((map) => map.requirementId) } },
            select: { id: true, identifier: true, name: true },
          })
        : [];
      const requirementById = new Map(requirements.map((r) => [r.id, r]));

      const openTasks = control.tasks.filter(
        (task) => task.status !== 'done' && task.status !== 'not_relevant',
      );
      const unpublishedPolicies = control.policies.filter(
        (policy) => policy.status !== 'published',
      );

      return json({
        id: control.id,
        name: control.name,
        description: control.description,
        lastReviewDate: control.lastReviewDate,
        nextReviewDate: control.nextReviewDate,
        // The two counts a caller usually wants before reading the detail.
        openTaskCount: openTasks.length,
        unpublishedPolicyCount: unpublishedPolicies.length,
        evidenceCount: control.evidenceLinks.length,
        requirements: activeMaps.map((map) => ({
          requirementMapId: map.id,
          frameworkId: map.frameworkInstanceId,
          identifier:
            requirementById.get(map.requirementId)?.identifier ?? null,
          name: requirementById.get(map.requirementId)?.name ?? null,
        })),
        policies: control.policies,
        tasks: control.tasks,
        evidence: control.evidenceLinks,
      });
    },
  );

  // ---- list_evidence -----------------------------------------------------
  server.registerTool(
    'list_evidence',
    {
      title: 'List evidence',
      description:
        "List the evidence submissions in the caller's organization, optionally filtered by status. This is where an evidenceSubmissionId comes from, so call it before link_evidence. Paged: 100 rows by default, 500 at most. Follow nextOffset for the rest.",
      inputSchema: {
        status: z
          .enum(['pending', 'approved', 'rejected'])
          .optional()
          .describe('Optional evidence status filter'),
        ...pageSchema,
      },
    },
    async ({ status, ...rest }) => {
      const p = page(rest);
      const rows = await db.evidenceSubmission.findMany({
        where: {
          organizationId: org,
          ...(status ? { status } : {}),
        },
        select: {
          id: true,
          formType: true,
          status: true,
          category: true,
          validUntil: true,
          submittedAt: true,
          reviewedAt: true,
          _count: { select: { evidenceLinks: true } },
        },
        orderBy: { submittedAt: 'desc' },
        take: p.take,
        skip: p.skip,
      });
      const { items, meta } = paged(rows, p);
      return json({
        ...meta,
        // `data` is deliberately not returned: a submission payload can be
        // large, and a list is for choosing one, not for reading them all.
        evidence: items.map((submission) => ({
          id: submission.id,
          formType: submission.formType,
          status: submission.status,
          category: submission.category,
          validUntil: submission.validUntil,
          submittedAt: submission.submittedAt,
          reviewedAt: submission.reviewedAt,
          linkedControlCount: submission._count.evidenceLinks,
        })),
      });
    },
  );

  // ---- get_task ----------------------------------------------------------
  server.registerTool(
    'get_task',
    {
      title: 'Get task',
      description:
        'Read one task in full, including its description, the controls it belongs to, and whether it requires evidence. Call this before update_task_status: a task with requiresEvidence cannot be set to done until an attachment exists, and this is how you find that out without failing the write.',
      inputSchema: {
        taskId: z.string().describe('Task id from list_tasks'),
      },
    },
    async ({ taskId }) => {
      const task = await db.task.findUnique({
        where: { id: taskId },
        select: {
          id: true,
          organizationId: true,
          title: true,
          description: true,
          status: true,
          requiresEvidence: true,
          frequency: true,
          department: true,
          assigneeId: true,
          reviewDate: true,
          lastCompletedAt: true,
          deletedAt: true,
          controls: { select: { id: true, name: true } },
        },
      });
      if (!task || task.organizationId !== org || task.deletedAt) {
        return errorJson('Task not found');
      }

      const body = truncateBody(task.description ?? '');
      return json({
        id: task.id,
        title: task.title,
        description: body.text,
        descriptionTruncated: body.truncated,
        status: task.status,
        requiresEvidence: task.requiresEvidence,
        frequency: task.frequency,
        department: task.department,
        assigneeId: task.assigneeId,
        reviewDate: task.reviewDate,
        lastCompletedAt: task.lastCompletedAt,
        controls: task.controls,
      });
    },
  );
}
