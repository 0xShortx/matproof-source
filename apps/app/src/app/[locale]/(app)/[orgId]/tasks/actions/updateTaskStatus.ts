'use server';

import { authActionClient } from '@/actions/safe-action';
import { TaskStatus } from '@db';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const updateTaskStatusSchema = z.object({
  id: z.string(),
  status: z.nativeEnum(TaskStatus),
});

export const updateTaskStatusAction = authActionClient
  .inputSchema(updateTaskStatusSchema)
  .metadata({
    name: 'update-task-status',
    track: {
      event: 'update_task_status',
      description: 'Update Task Status from List View',
      channel: 'server',
    },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { id, status } = parsedInput;
    const { activeOrganizationId } = ctx.session;

    if (!activeOrganizationId) {
      return {
        success: false,
        error: 'Not authorized',
      };
    }

    try {
      const task = await db.task.findUnique({
        where: {
          id,
          organizationId: activeOrganizationId,
        },
      });

      if (!task) {
        return {
          success: false,
          error: 'Task not found',
        };
      }

      // If marking as done, check if task requires evidence
      if (status === 'done' && task.status !== 'done') {
        if (task.requiresEvidence) {
          const attachmentCount = await db.attachment.count({
            where: {
              entityId: id,
              entityType: 'task',
              organizationId: activeOrganizationId,
            },
          });

          if (attachmentCount === 0) {
            return {
              success: false,
              error: 'This task requires evidence before it can be marked as done. Please open the task and upload at least one document.',
            };
          }
        }
      }

      // Update the task status
      await db.task.update({
        where: { id },
        data: { status },
      });

      // Revalidate paths to update UI
      revalidatePath(`/${activeOrganizationId}/tasks`);

      return {
        success: true,
      };
    } catch (error) {
      console.error(error);
      return {
        success: false,
        error: 'Failed to update task status',
      };
    }
  });
