'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';

const deleteFrameworkSchema = z.object({
  id: z.string(),
  entityId: z.string(),
});

export const deleteFrameworkAction = authActionClient
  .inputSchema(deleteFrameworkSchema)
  .metadata({
    name: 'delete-framework',
    track: {
      event: 'delete-framework',
      description: 'Delete Framework Instance',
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
          error: 'Only admins and owners can delete frameworks',
        };
      }

      const frameworkInstance = await db.frameworkInstance.findUnique({
        where: {
          id,
          organizationId: activeOrganizationId,
        },
      });

      if (!frameworkInstance) {
        return {
          success: false,
          error: 'Framework instance not found',
        };
      }

      const now = new Date();

      // Find all controls mapped to this framework instance
      const controlIds = await db.requirementMap.findMany({
        where: { frameworkInstanceId: id },
        select: { controlId: true },
        distinct: ['controlId'],
      });

      // Soft-delete the framework instance
      await db.frameworkInstance.update({
        where: { id },
        data: { deletedAt: now },
      });

      // Soft-delete controls that are only linked to this framework
      for (const { controlId } of controlIds) {
        const otherMappings = await db.requirementMap.count({
          where: {
            controlId,
            frameworkInstanceId: { not: id },
            frameworkInstance: { deletedAt: null },
          },
        });

        if (otherMappings === 0) {
          // Control is only linked to this (now deleted) framework
          const control = await db.control.findUnique({
            where: { id: controlId },
            select: {
              policies: { select: { id: true } },
              tasks: { select: { id: true } },
            },
          });

          if (control) {
            // Soft-delete policies exclusively linked to this control
            for (const policy of control.policies) {
              const otherControlLinks = await db.policy.findUnique({
                where: { id: policy.id },
                select: { controls: { select: { id: true }, where: { id: { not: controlId } } } },
              });
              if (otherControlLinks && otherControlLinks.controls.length === 0) {
                await db.policy.update({
                  where: { id: policy.id },
                  data: { deletedAt: now },
                });
              }
            }

            // Soft-delete tasks exclusively linked to this control
            for (const task of control.tasks) {
              const otherControlLinks = await db.task.findUnique({
                where: { id: task.id },
                select: { controls: { select: { id: true }, where: { id: { not: controlId } } } },
              });
              if (otherControlLinks && otherControlLinks.controls.length === 0) {
                await db.task.update({
                  where: { id: task.id },
                  data: { deletedAt: now },
                });
              }
            }

            await db.control.update({
              where: { id: controlId },
              data: { deletedAt: now },
            });
          }
        }
      }

      // Revalidate paths to update UI
      revalidatePath(`/${activeOrganizationId}/frameworks`);
      revalidateTag('frameworks', 'max');

      return {
        success: true,
      };
    } catch (error) {
      console.error(error);
      return {
        success: false,
        error: 'Failed to delete framework instance',
      };
    }
  });
