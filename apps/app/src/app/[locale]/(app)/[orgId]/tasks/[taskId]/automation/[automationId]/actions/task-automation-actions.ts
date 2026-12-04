'use server';

/**
 * Server actions for task automation.
 *
 * Everything here runs in the Next.js server process and writes directly to
 * Postgres / S3 / Trigger.dev — the old "enterprise API" indirection was
 * removed in 2026-04 (commit 312fd1791 + follow-ups).
 */

import { CopyObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { aiModel, STANDARD_ROUTING } from '@matproof/ai';
import { generateObject } from 'ai';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';
import { BUCKET_NAME, s3Client } from '@/app/s3';
import { auth } from '@/utils/auth';
import { db } from '@db/server';
import {  } from '@matproof/db';

/**
 * Ensure the caller is a member of the org that owns this automation.
 * Returns the automation + orgId on success, or an error payload.
 */
async function guardAutomation(automationId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return { error: 'Unauthorized' as const };
  }

  const automation = await db.evidenceAutomation.findFirst({
    where: { id: automationId },
    select: {
      id: true,
      taskId: true,
      isEnabled: true,
      task: { select: { organizationId: true } },
    },
  });
  if (!automation) return { error: 'Not found' as const };

  const member = await db.member.findFirst({
    where: {
      organizationId: automation.task.organizationId,
      userId: session.user.id,
      deactivated: false,
    },
    select: { id: true },
  });
  if (!member) return { error: 'Forbidden' as const };

  return {
    automation,
    orgId: automation.task.organizationId,
    userId: session.user.id,
  };
}

async function revalidateCurrentPath() {
  const headersList = await headers();
  let path = headersList.get('x-pathname') || headersList.get('referer') || '';
  path = path.replace(/\/[a-z]{2}\//, '/');
  revalidatePath(path);
}

function draftKey(orgId: string, taskId: string, automationId: string) {
  return `tasks-automations/${orgId}/${taskId}/${automationId}/draft.js`;
}

function versionKey(orgId: string, taskId: string, automationId: string, version: number) {
  return `tasks-automations/${orgId}/${taskId}/${automationId}/v${version}.js`;
}

/**
 * Trigger a manual automation run.
 */
export async function executeAutomationScript(data: {
  orgId: string;
  taskId: string;
  automationId: string;
  version?: number; // reserved; version selection not implemented yet
}) {
  try {
    const guard = await guardAutomation(data.automationId);
    if ('error' in guard) return { success: false, error: guard.error };

    const run = await db.evidenceAutomationRun.create({
      data: {
        evidenceAutomationId: guard.automation.id,
        taskId: guard.automation.taskId,
        status: 'pending',
        triggeredBy: 'manual',
      },
      select: { id: true },
    });

    const { tasks } = await import('@trigger.dev/sdk');
    const handle = await tasks.trigger('execute-automation-script', {
      orgId: guard.orgId,
      taskId: guard.automation.taskId,
      automationId: guard.automation.id,
      runId: run.id,
    });

    return {
      success: true,
      data: { runId: handle.id, automationRunId: run.id },
    };
  } catch (error) {
    console.error('[executeAutomationScript] Failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to execute script',
    };
  }
}

/**
 * Read the current draft script for an automation from S3.
 * Used by the workflow visualizer to analyze what the user has authored.
 */
export async function getAutomationDraft(
  orgId: string,
  taskId: string,
  automationId: string,
) {
  try {
    const guard = await guardAutomation(automationId);
    if ('error' in guard) return { success: false, error: guard.error };

    if (guard.orgId !== orgId || guard.automation.taskId !== taskId) {
      return { success: false, error: 'Mismatched org / task' };
    }

    if (!BUCKET_NAME || !s3Client) {
      return { success: false, error: 'S3 not configured' };
    }

    const key = draftKey(orgId, taskId, automationId);
    try {
      const { Body } = await s3Client.send(
        new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key }),
      );
      if (!Body) return { success: false, error: 'Script not found' };
      const content = await Body.transformToString();
      return { success: true, data: { content, key } };
    } catch (error: any) {
      // S3 NoSuchKey shows up with name === 'NoSuchKey'
      if (error?.name === 'NoSuchKey' || error?.$metadata?.httpStatusCode === 404) {
        return { success: false, error: 'Script not found' };
      }
      throw error;
    }
  } catch (error) {
    console.error('[getAutomationDraft] Failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to load script',
    };
  }
}

/**
 * Use AI to analyze a draft script and produce a workflow visualization
 * (steps, integrations used, title). Returns fallback-friendly data.
 */
const analyzeSchema = z.object({
  title: z.string().min(1).max(120),
  integrationsUsed: z
    .array(z.object({ name: z.string(), link: z.string() }))
    .default([]),
  steps: z
    .array(
      z.object({
        title: z.string().min(1).max(100),
        description: z.string().max(300),
        type: z.enum(['trigger', 'action', 'condition', 'output']),
        iconType: z.enum([
          'start',
          'fetch',
          'login',
          'check',
          'process',
          'filter',
          'notify',
          'complete',
          'error',
        ]),
      }),
    )
    .min(1)
    .max(12),
});

export async function analyzeAutomationWorkflow(scriptContent: string) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
      return { success: false, error: 'Unauthorized' };
    }
    if (!scriptContent || scriptContent.trim().length === 0) {
      return { success: false, error: 'Empty script' };
    }

    const trimmed = scriptContent.slice(0, 8_000);
    const { object } = await generateObject({
      // analyzeAutomationWorkflow takes only a script string — no org in scope,
      // so Confidential AI Mode cannot be consulted. Explicit decision, not an
      // omission: thread an org id in if this ever sees customer content.
      model: aiModel('fast', STANDARD_ROUTING),
      system:
        'You analyze a Lambda-style compliance automation script (JavaScript) and ' +
        'produce a short workflow visualization. Be factual. Derive the title from ' +
        'what the script actually does. For integrationsUsed, list third-party ' +
        'services the script calls (GitHub, AWS, Slack, etc.) with their marketing URL.',
      prompt: `SCRIPT:\n\`\`\`js\n${trimmed}\n\`\`\``,
      schema: analyzeSchema,
    });

    return {
      success: true,
      data: { ...object, description: object.title },
    };
  } catch (error) {
    console.error('[analyzeAutomationWorkflow] Failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to analyze workflow',
    };
  }
}

/**
 * Publish the current draft as a new version.
 * Copies draft.js → v{N}.js in S3, creates an EvidenceAutomationVersion row,
 * and enables the automation.
 */
export async function publishAutomation(
  _orgId: string,
  _taskId: string,
  automationId: string,
  changelog?: string,
) {
  try {
    const guard = await guardAutomation(automationId);
    if ('error' in guard) return { success: false, error: guard.error };

    if (!BUCKET_NAME || !s3Client) {
      return { success: false, error: 'S3 not configured' };
    }

    const latest = await db.evidenceAutomationVersion.findFirst({
      where: { evidenceAutomationId: automationId },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    const nextVersion = (latest?.version ?? 0) + 1;

    const src = draftKey(guard.orgId, guard.automation.taskId, automationId);
    const dst = versionKey(guard.orgId, guard.automation.taskId, automationId, nextVersion);

    try {
      await s3Client.send(
        new CopyObjectCommand({
          Bucket: BUCKET_NAME,
          CopySource: `${BUCKET_NAME}/${src}`,
          Key: dst,
        }),
      );
    } catch (error) {
      console.error('[publishAutomation] S3 copy failed:', error);
      return {
        success: false,
        error: 'Draft script not found — author and save the script before publishing.',
      };
    }

    const version = await db.evidenceAutomationVersion.create({
      data: {
        evidenceAutomationId: automationId,
        version: nextVersion,
        scriptKey: dst,
        changelog: changelog ?? null,
        publishedBy: guard.userId,
      },
    });

    await db.evidenceAutomation.update({
      where: { id: automationId },
      data: { isEnabled: true },
    });

    await revalidateCurrentPath();
    return { success: true, version };
  } catch (error) {
    console.error('[publishAutomation] Failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to publish automation',
    };
  }
}

/**
 * Restore a published version back to the draft slot.
 * Copies v{N}.js → draft.js in S3. Does not modify version history.
 */
export async function restoreVersion(
  _orgId: string,
  _taskId: string,
  automationId: string,
  version: number,
) {
  try {
    const guard = await guardAutomation(automationId);
    if ('error' in guard) return { success: false, error: guard.error };

    if (!BUCKET_NAME || !s3Client) {
      return { success: false, error: 'S3 not configured' };
    }

    const versionRow = await db.evidenceAutomationVersion.findUnique({
      where: {
        evidenceAutomationId_version: {
          evidenceAutomationId: automationId,
          version,
        },
      },
      select: { scriptKey: true },
    });
    if (!versionRow) {
      return { success: false, error: `Version ${version} not found` };
    }

    const dst = draftKey(guard.orgId, guard.automation.taskId, automationId);

    // Read from the stored script key then write as the new draft. CopySource
    // needs the bucket prefix; the scriptKey is already the S3 key.
    try {
      const { Body } = await s3Client.send(
        new GetObjectCommand({ Bucket: BUCKET_NAME, Key: versionRow.scriptKey }),
      );
      if (!Body) throw new Error('Version script body missing');
      const content = await Body.transformToString();
      await s3Client.send(
        new PutObjectCommand({
          Bucket: BUCKET_NAME,
          Key: dst,
          Body: content,
          ContentType: 'application/javascript',
        }),
      );
    } catch (error) {
      console.error('[restoreVersion] S3 copy failed:', error);
      return {
        success: false,
        error: 'Failed to restore version — the stored script may be missing.',
      };
    }

    await revalidateCurrentPath();
    return { success: true };
  } catch (error) {
    console.error('[restoreVersion] Failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to restore version',
    };
  }
}

/**
 * Load chat history for an automation.
 */
export async function loadChatHistory(automationId: string, offset = 0, limit = 50) {
  try {
    const guard = await guardAutomation(automationId);
    if ('error' in guard) return { success: false, error: guard.error };

    const automation = await db.evidenceAutomation.findUnique({
      where: { id: automationId },
      select: { chatHistory: true },
    });
    if (!automation) return { success: false, error: 'Not found' };

    let all: any[] = [];
    if (automation.chatHistory) {
      try {
        const parsed = JSON.parse(automation.chatHistory);
        if (Array.isArray(parsed)) all = parsed;
      } catch {
        all = [];
      }
    }
    const slice = all.slice(offset, offset + limit);

    return {
      success: true,
      data: {
        messages: slice,
        total: all.length,
        hasMore: offset + slice.length < all.length,
      },
    };
  } catch (error) {
    console.error('[loadChatHistory] Failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to load chat history',
    };
  }
}

/**
 * Save chat history for an automation.
 */
export async function saveChatHistory(automationId: string, messages: any[]) {
  try {
    const guard = await guardAutomation(automationId);
    if ('error' in guard) return { success: false, error: guard.error };

    await db.evidenceAutomation.update({
      where: { id: guard.automation.id },
      data: { chatHistory: JSON.stringify(messages) },
    });

    return { success: true };
  } catch (error) {
    console.error('[saveChatHistory] Failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to save chat history',
    };
  }
}

/**
 * Update evaluation criteria for an automation.
 */
export async function updateEvaluationCriteria(
  automationId: string,
  evaluationCriteria: string,
) {
  try {
    const guard = await guardAutomation(automationId);
    if ('error' in guard) return { success: false, error: guard.error };

    await db.evidenceAutomation.update({
      where: { id: automationId },
      data: { evaluationCriteria },
    });

    await revalidateCurrentPath();
    return { success: true };
  } catch (error) {
    console.error('[updateEvaluationCriteria] Failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update evaluation criteria',
    };
  }
}

/**
 * Toggle automation enabled state.
 */
export async function toggleAutomationEnabled(automationId: string, isEnabled: boolean) {
  try {
    const guard = await guardAutomation(automationId);
    if ('error' in guard) return { success: false, error: guard.error };

    await db.evidenceAutomation.update({
      where: { id: automationId },
      data: { isEnabled },
    });

    await revalidateCurrentPath();
    return { success: true };
  } catch (error) {
    console.error('[toggleAutomationEnabled] Failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to toggle automation',
    };
  }
}
