import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { db } from '@db';
import type { CommentEntityType } from '@matproof/db';
import type { AuthContext } from '../../auth/types';
import type { CommentsService } from '../../comments/comments.service';
import type { EvidenceLinksService } from '../../evidence-links/evidence-links.service';
import type { TasksService } from '../../tasks/tasks.service';
import type { McpToolContext } from '../mcp.service';
import { emitMcpAudit } from '../mcp-audit';
import { errorJson, json } from './shared';

/**
 * Services the write tools call. Injected into McpService and forwarded here so
 * the tools reuse the exact same business logic (and guards) as the REST
 * controllers — no duplicated query logic.
 */
export interface McpWriteDeps {
  tasks: TasksService;
  comments: CommentsService;
  evidenceLinks: EvidenceLinksService;
}

/**
 * Registers the v2 write tools on a per-request MCP server. All three are
 * org-scoped (via ctx.organizationId) and gated on the caller's API-key scopes,
 * mirroring the `@RequirePermission(resource, action)` the REST endpoints use.
 *
 * Actor resolution: under per-user OAuth (v2 Slice 2) ctx carries userId +
 * memberId and writes attribute to the real user. Under API-key auth there is
 * no user, so we attribute to the org's oldest active owner (same fallback the
 * REST API-key path uses — TasksService.getApiKeyActorUserId).
 */
export function registerWriteTools(
  server: McpServer,
  ctx: McpToolContext,
  deps: McpWriteDeps,
): void {
  // ---- update_task_status ------------------------------------------------
  server.registerTool(
    'update_task_status',
    {
      title: 'Update task status',
      description:
        "Update the status of a task in the caller's organization. A task that requires evidence cannot be set to 'done' until an attachment is uploaded.",
      inputSchema: {
        taskId: z.string().describe('Task id from list_tasks'),
        status: z
          .enum([
            'todo',
            'in_progress',
            'in_review',
            'done',
            'not_relevant',
            'failed',
          ])
          .describe('New task status'),
      },
    },
    async ({ taskId, status }) => {
      if (!hasScope(ctx, 'task:update')) {
        return errorJson('Missing required scope: task:update');
      }
      try {
        const actor = await resolveActor(ctx);
        const updated = await deps.tasks.updateTask(
          ctx.organizationId,
          taskId,
          { status },
          actor.userId,
        );
        await emitMcpAudit({
          organizationId: ctx.organizationId,
          userId: actor.userId,
          memberId: actor.memberId,
          entityType: 'task',
          entityId: taskId,
          description: `Updated task status to ${status} via MCP`,
          data: { tool: 'update_task_status', status },
        });
        return json({
          ok: true,
          task: { id: updated.id, status: updated.status },
        });
      } catch (err) {
        return errorJson(toMessage(err, 'Failed to update task'));
      }
    },
  );

  // ---- create_comment ----------------------------------------------------
  server.registerTool(
    'create_comment',
    {
      title: 'Create comment',
      description:
        "Add a comment to a task, policy, vendor, or risk in the caller's organization.",
      inputSchema: {
        entityType: z
          .enum(['task', 'policy', 'vendor', 'risk'])
          .describe('Type of entity to comment on'),
        entityId: z
          .string()
          .describe('Id of the task / policy / vendor / risk'),
        content: z
          .string()
          .min(1)
          .max(2000)
          .describe('Comment text (max 2000 chars)'),
      },
    },
    async ({ entityType, entityId, content }) => {
      // Comments reuse the 'task' resource for RBAC (see comments.controller).
      if (!hasScope(ctx, 'task:create')) {
        return errorJson('Missing required scope: task:create');
      }
      try {
        const actor = await resolveActor(ctx);
        const comment = await deps.comments.createComment(
          ctx.organizationId,
          actor.userId,
          {
            content,
            entityId,
            entityType: entityType as CommentEntityType,
          },
        );
        await emitMcpAudit({
          organizationId: ctx.organizationId,
          userId: actor.userId,
          memberId: actor.memberId,
          entityType,
          entityId,
          description: `Added a comment to a ${entityType} via MCP`,
          data: { tool: 'create_comment', entityType },
        });
        return json({ ok: true, comment: { id: comment.id } });
      } catch (err) {
        return errorJson(toMessage(err, 'Failed to create comment'));
      }
    },
  );

  // ---- link_evidence -----------------------------------------------------
  server.registerTool(
    'link_evidence',
    {
      title: 'Link evidence',
      description:
        "Link an evidence submission to a control in the caller's organization, optionally scoped to one requirement.",
      inputSchema: {
        evidenceSubmissionId: z.string().describe('Evidence submission id'),
        controlId: z.string().describe('Control id from list_controls'),
        requirementMapId: z
          .string()
          .optional()
          .describe(
            'Optional requirement map id to scope the link to one requirement',
          ),
        note: z
          .string()
          .max(500)
          .optional()
          .describe('Optional note (max 500 chars)'),
      },
    },
    async ({ evidenceSubmissionId, controlId, requirementMapId, note }) => {
      if (!hasScope(ctx, 'evidence:create')) {
        return errorJson('Missing required scope: evidence:create');
      }
      try {
        const actor = await resolveActor(ctx);
        const authContext: AuthContext = {
          organizationId: ctx.organizationId,
          authType: 'api-key',
          isApiKey: true,
          isPlatformAdmin: false,
          userRoles: null,
          userId: actor.userId,
          memberId: actor.memberId,
          locale: 'en',
        };
        const link = await deps.evidenceLinks.createLink({
          organizationId: ctx.organizationId,
          authContext,
          payload: { evidenceSubmissionId, controlId, requirementMapId, note },
        });
        await emitMcpAudit({
          organizationId: ctx.organizationId,
          userId: actor.userId,
          memberId: actor.memberId,
          entityType: 'control',
          entityId: controlId,
          description: 'Linked evidence to a control via MCP',
          data: { tool: 'link_evidence', evidenceSubmissionId },
        });
        return json({ ok: true, evidenceLink: { id: link.id } });
      } catch (err) {
        return errorJson(toMessage(err, 'Failed to link evidence'));
      }
    },
  );
}

/**
 * Scope check mirroring PermissionGuard: an explicit scope list must contain the
 * required `resource:action`; an EMPTY scope list means legacy full access
 * (permission.guard.ts:60-63) so existing keys keep working.
 */
function hasScope(ctx: McpToolContext, required: string): boolean {
  if (!ctx.scopes || ctx.scopes.length === 0) return true;
  return ctx.scopes.includes(required);
}

/**
 * Resolve the actor to attribute a write to. Prefers the real OAuth user
 * (ctx.userId + ctx.memberId); otherwise falls back to the org's oldest active
 * owner (API-key auth has no user). AuditLog.userId is non-null and
 * comments/evidence need a Member, so both ids are required.
 */
async function resolveActor(
  ctx: McpToolContext,
): Promise<{ userId: string; memberId: string }> {
  if (ctx.userId && ctx.memberId) {
    return { userId: ctx.userId, memberId: ctx.memberId };
  }
  const owner = await db.member.findFirst({
    where: {
      organizationId: ctx.organizationId,
      deactivated: false,
      isActive: true,
      role: { contains: 'owner' },
    },
    orderBy: { createdAt: 'asc' },
    select: { id: true, userId: true },
  });
  if (!owner?.userId) {
    throw new Error(
      'No active organization owner to attribute this change to. MCP writes require an active owner member.',
    );
  }
  return { userId: owner.userId, memberId: owner.id };
}

function toMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}
