'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';

const restoreFrameworkSchema = z.object({
  id: z.string(),
  entityId: z.string(),
});

export const restoreFrameworkAction = authActionClient
  .inputSchema(restoreFrameworkSchema)
  .metadata({
    name: 'restore-framework',
    track: {
      event: 'restore-framework',
      description: 'Restore Deleted Framework Instance',
      channel: 'server',
    },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { id } = parsedInput;
    const { activeOrganizationId } = ctx.session;

    if (!activeOrganizationId) {
      return {
        success: false,
        error: 'Not authorized',
      };
    }

    try {
      // Check if user has admin/owner permissions
      const currentUserMember = await db.member.findFirst({
        where: {
          organizationId: activeOrganizationId,
          userId: ctx.user.id,
          deactivated: false,
        },
      });

      if (
        !currentUserMember ||
        (!currentUserMember.role.includes('admin') && !currentUserMember.role.includes('owner'))
      ) {
        return {
          success: false,
          error: 'Only admins and owners can restore frameworks',
        };
      }

      // Find the soft-deleted framework (explicit deletedAt bypasses extension filter)
      const frameworkInstance = await db.frameworkInstance.findFirst({
        where: {
          id,
          organizationId: activeOrganizationId,
          deletedAt: { not: null },
        },
      });

      if (!frameworkInstance) {
        return {
          success: false,
          error: 'Deleted framework not found',
        };
      }

      // Check 30-day restore window
      const deletedAt = new Date(frameworkInstance.deletedAt!);
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      if (deletedAt < thirtyDaysAgo) {
        return {
          success: false,
          error: 'Restore window has expired (30 days)',
        };
      }

      // Restore the framework instance
      await db.frameworkInstance.update({
        where: { id },
        data: { deletedAt: null },
      });

      // Find controls that were soft-deleted at the same time
      const controlIds = await db.requirementMap.findMany({
        where: { frameworkInstanceId: id },
        select: { controlId: true },
        distinct: ['controlId'],
      });

      for (const { controlId } of controlIds) {
        // Find control if it was deleted at the same timestamp
        const control = await db.control.findFirst({
          where: {
            id: controlId,
            deletedAt: frameworkInstance.deletedAt,
          },
          select: {
            id: true,
            policies: {
              select: { id: true },
              where: { deletedAt: frameworkInstance.deletedAt },
            },
            tasks: {
              select: { id: true },
              where: { deletedAt: frameworkInstance.deletedAt },
            },
          },
        });

        if (control) {
          // Restore policies deleted at the same time
          for (const policy of control.policies) {
            await db.policy.update({
              where: { id: policy.id },
              data: { deletedAt: null },
            });
          }

          // Restore tasks deleted at the same time
          for (const task of control.tasks) {
            await db.task.update({
              where: { id: task.id },
              data: { deletedAt: null },
            });
          }

          // Restore the control itself
          await db.control.update({
            where: { id: controlId },
            data: { deletedAt: null },
          });
        }
      }

      revalidatePath(`/${activeOrganizationId}/frameworks`);
      revalidateTag('frameworks', 'max');

      return {
        success: true,
      };
    } catch (error) {
      console.error(error);
      return {
        success: false,
        error: 'Failed to restore framework instance',
      };
    }
  });
