'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const STATUSES = [
  'open',
  'detected',
  'investigating',
  'contained',
  'resolved',
  'closed',
] as const;

type IncidentStatus = (typeof STATUSES)[number];

/**
 * Timestamp that each status is responsible for stamping the first time the
 * incident reaches it. `open` / `detected` / `investigating` have no dedicated
 * column: `createdAt`, `detectedAt` and `classifiedAt` are owned by creation and
 * by the DORA classification action respectively.
 */
const STATUS_TIMESTAMP: Partial<Record<IncidentStatus, 'containedAt' | 'resolvedAt' | 'closedAt'>> =
  {
    contained: 'containedAt',
    resolved: 'resolvedAt',
    closed: 'closedAt',
  };

/**
 * Record incident response progress: status transitions plus the narrative and
 * recovery fields DORA Art. 17 expects a firm to keep.
 *
 * Before this action the app could create and classify an incident but never
 * advance it — `status`, `containedAt`, `resolvedAt`, `closedAt`, `rootCause`,
 * `containmentActions`, `resolutionNotes` and `lessonsLearned` had no writer
 * anywhere in the UI, so the timeline froze at creation and the four narrative
 * fields were permanently unreachable.
 */
export const updateIncidentResponseAction = authActionClient
  .inputSchema(
    z.object({
      incidentId: z.string().min(1),
      status: z.enum(STATUSES),
      rootCause: z.string().max(5000).optional().nullable(),
      containmentActions: z.string().max(5000).optional().nullable(),
      resolutionNotes: z.string().max(5000).optional().nullable(),
      lessonsLearned: z.string().max(5000).optional().nullable(),
      actualRecoveryTime: z.number().int().min(0).max(525600).optional().nullable(),
    }),
  )
  .metadata({
    name: 'update-incident-response',
    track: { event: 'update-incident-response', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }
    const organizationId = session.activeOrganizationId;

    const existing = await db.iCTIncident.findUnique({
      where: { id: parsedInput.incidentId },
      select: {
        id: true,
        organizationId: true,
        status: true,
        containedAt: true,
        resolvedAt: true,
        closedAt: true,
        bafinReportRequired: true,
        bafinInitialReportAt: true,
      },
    });
    if (!existing || existing.organizationId !== organizationId) {
      throw new Error('Incident not found');
    }

    const now = new Date();
    const stampField = STATUS_TIMESTAMP[parsedInput.status];

    // Only stamp the first time the incident reaches a stage. Re-saving at the
    // same status must not move a timestamp that is already on the record — for
    // a regulator-facing document the first occurrence is the true one.
    const timestampPatch =
      stampField && existing[stampField] === null ? { [stampField]: now } : {};

    // Timestamps must not contradict each other: contained <= resolved <= closed.
    // A record where the incident closes before it was contained is not merely
    // untidy, it is indefensible in an audit, so reject rather than store it.
    const contained = ('containedAt' in timestampPatch ? now : existing.containedAt) ?? null;
    const resolved = ('resolvedAt' in timestampPatch ? now : existing.resolvedAt) ?? null;
    const closed = ('closedAt' in timestampPatch ? now : existing.closedAt) ?? null;

    if (contained && resolved && resolved < contained) {
      throw new Error('Resolved time cannot be earlier than contained time');
    }
    if (resolved && closed && closed < resolved) {
      throw new Error('Closed time cannot be earlier than resolved time');
    }
    if (contained && closed && closed < contained) {
      throw new Error('Closed time cannot be earlier than contained time');
    }

    await db.iCTIncident.update({
      where: { id: parsedInput.incidentId },
      data: {
        status: parsedInput.status,
        ...timestampPatch,
        rootCause: parsedInput.rootCause ?? null,
        containmentActions: parsedInput.containmentActions ?? null,
        resolutionNotes: parsedInput.resolutionNotes ?? null,
        lessonsLearned: parsedInput.lessonsLearned ?? null,
        actualRecoveryTime: parsedInput.actualRecoveryTime ?? null,
      },
    });

    revalidatePath(`/[locale]/(app)/[orgId]/incidents/${parsedInput.incidentId}`, 'page');
    revalidatePath(`/[locale]/(app)/[orgId]/incidents`, 'page');

    // Advisory, not a block. A firm may well have notified BaFin out of band
    // (phone, portal) without recording it here, and refusing to let them close
    // a genuinely finished incident would be worse than a warning. Surfaced so
    // the gap is visible while the detail is still fresh.
    const bafinReportOutstanding =
      existing.bafinReportRequired &&
      existing.bafinInitialReportAt === null &&
      (parsedInput.status === 'resolved' || parsedInput.status === 'closed');

    return { success: true, status: parsedInput.status, bafinReportOutstanding };
  });
