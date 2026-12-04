'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const STAGE_FIELD = {
  initial: 'bafinInitialReportAt',
  intermediate: 'bafinIntermediateReportAt',
  final: 'bafinFinalReportAt',
} as const;

type Stage = keyof typeof STAGE_FIELD;

/**
 * Record that a DORA Art. 19 report was actually submitted to the competent
 * authority.
 *
 * `BaFinReportPanel` could already AI-draft all three reports, but nothing wrote
 * the submission timestamps back, so every deadline rendered as pending or
 * overdue forever and the panel could never show progress. Evidence that a
 * report was filed on time is the whole point of the Art. 19 trail.
 */
export const markBafinReportSubmittedAction = authActionClient
  .inputSchema(
    z.object({
      incidentId: z.string().min(1),
      stage: z.enum(['initial', 'intermediate', 'final']),
      // Optional: the authority's acknowledgement reference, when the firm has
      // one. Shared across stages — BaFin issues one reference per incident.
      bafinReferenceNumber: z.string().max(100).optional().nullable(),
    }),
  )
  .metadata({
    name: 'mark-bafin-report-submitted',
    track: { event: 'mark-bafin-report-submitted', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }
    const organizationId = session.activeOrganizationId;

    const stage = parsedInput.stage as Stage;
    const field = STAGE_FIELD[stage];

    const existing = await db.iCTIncident.findUnique({
      where: { id: parsedInput.incidentId },
      select: {
        id: true,
        organizationId: true,
        bafinReferenceNumber: true,
        bafinInitialReportAt: true,
        bafinIntermediateReportAt: true,
        bafinFinalReportAt: true,
      },
    });
    if (!existing || existing.organizationId !== organizationId) {
      throw new Error('Incident not found');
    }

    // Submission is a fact about the past. Recording it twice would overwrite
    // the real filing time with a later one and quietly destroy the evidence
    // that the deadline was met.
    if (existing[field] !== null) {
      throw new Error('That report is already recorded as submitted');
    }

    // Art. 19 reports are sequential: intermediate follows initial, final
    // follows intermediate. Recording them out of order would produce a trail
    // that cannot be true.
    if (stage === 'intermediate' && existing.bafinInitialReportAt === null) {
      throw new Error('Record the initial report before the intermediate one');
    }
    if (stage === 'final' && existing.bafinIntermediateReportAt === null) {
      throw new Error('Record the intermediate report before the final one');
    }

    await db.iCTIncident.update({
      where: { id: parsedInput.incidentId },
      data: {
        [field]: new Date(),
        // Keep an existing reference unless a new one was supplied.
        ...(parsedInput.bafinReferenceNumber
          ? { bafinReferenceNumber: parsedInput.bafinReferenceNumber }
          : {}),
      },
    });

    revalidatePath(`/[locale]/(app)/[orgId]/incidents/${parsedInput.incidentId}`, 'page');
    revalidatePath(`/[locale]/(app)/[orgId]/incidents`, 'page');

    return { success: true, stage };
  });
