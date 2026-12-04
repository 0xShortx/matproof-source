'use server';

import { authActionClient } from '@/actions/safe-action';
import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';

const createEvidenceLinkSchema = z.object({
  evidenceSubmissionId: z.string().min(1),
  controlId: z.string().min(1),
  requirementMapId: z.string().optional(),
  note: z.string().max(500).optional(),
});

export const createEvidenceLinkAction = authActionClient
  .inputSchema(createEvidenceLinkSchema)
  .metadata({
    name: 'create-evidence-link',
    track: {
      event: 'create_evidence_link',
      description: 'Link evidence to a control',
      channel: 'server',
    },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { evidenceSubmissionId, controlId, requirementMapId, note } = parsedInput;
    const { activeOrganizationId } = ctx.session;

    if (!activeOrganizationId) {
      return { success: false, error: 'Not authorized' };
    }

    const member = await auth.api.getActiveMember({
      headers: await headers(),
    });
    if (!member) {
      return { success: false, error: 'Member not found' };
    }

    // Validate evidence submission belongs to org
    const submission = await db.evidenceSubmission.findFirst({
      where: { id: evidenceSubmissionId, organizationId: activeOrganizationId },
    });
    if (!submission) {
      return { success: false, error: 'Evidence submission not found' };
    }

    // Validate control belongs to org
    const control = await db.control.findFirst({
      where: { id: controlId, organizationId: activeOrganizationId, deletedAt: null },
    });
    if (!control) {
      return { success: false, error: 'Control not found' };
    }

    // If requirementMapId, validate it belongs to this control
    if (requirementMapId) {
      const reqMap = await db.requirementMap.findFirst({
        where: { id: requirementMapId, controlId },
      });
      if (!reqMap) {
        return { success: false, error: 'Requirement not found for this control' };
      }
    }

    try {
      await db.evidenceLink.create({
        data: {
          evidenceSubmissionId,
          controlId,
          requirementMapId: requirementMapId || null,
          note: note || null,
          linkedById: member.id,
          organizationId: activeOrganizationId,
        },
      });

      revalidatePath(`/${activeOrganizationId}/controls/${controlId}`);

      return { success: true };
    } catch (error: any) {
      if (error?.code === 'P2002') {
        return { success: false, error: 'This evidence is already linked to this control/requirement' };
      }
      console.error('Failed to create evidence link:', error);
      return { success: false, error: 'Failed to create evidence link' };
    }
  });

const deleteEvidenceLinkSchema = z.object({
  id: z.string().min(1),
  controlId: z.string().min(1),
});

export const deleteEvidenceLinkAction = authActionClient
  .inputSchema(deleteEvidenceLinkSchema)
  .metadata({
    name: 'delete-evidence-link',
    track: {
      event: 'delete_evidence_link',
      description: 'Remove evidence link from a control',
      channel: 'server',
    },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { id, controlId } = parsedInput;
    const { activeOrganizationId } = ctx.session;

    if (!activeOrganizationId) {
      return { success: false, error: 'Not authorized' };
    }

    const link = await db.evidenceLink.findFirst({
      where: { id, organizationId: activeOrganizationId },
    });
    if (!link) {
      return { success: false, error: 'Evidence link not found' };
    }

    await db.evidenceLink.delete({ where: { id } });
    revalidatePath(`/${activeOrganizationId}/controls/${controlId}`);

    return { success: true };
  });
