'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

// Data-subject rights exercised via a DSAR (GDPR Art. 15–22).
const REQUEST_TYPE_VALUES = [
  'ACCESS', // Art. 15
  'RECTIFICATION', // Art. 16
  'ERASURE', // Art. 17
  'RESTRICTION', // Art. 18
  'PORTABILITY', // Art. 20
  'OBJECTION', // Art. 21
  'AUTOMATED_DECISION', // Art. 22
] as const;

const STATUS_VALUES = [
  'RECEIVED',
  'IDENTITY_VERIFICATION',
  'IN_PROGRESS',
  'FULFILLED',
  'PARTIALLY_FULFILLED',
  'REFUSED',
  'WITHDRAWN',
] as const;

// Statuses that close the Art. 12(3) clock — reaching one stamps fulfilledAt.
const CLOSING_STATUSES = new Set([
  'FULFILLED',
  'PARTIALLY_FULFILLED',
  'REFUSED',
]);

const DSAR_ROUTE = `/[locale]/(app)/[orgId]/privacy/dsar`;

// Art. 12(3): controllers respond at the latest within one month of receipt.
const addMonths = (date: Date, months: number) =>
  new Date(date.getFullYear(), date.getMonth() + months, date.getDate());

export const saveDsarRequestAction = authActionClient
  .inputSchema(
    z.object({
      id: z.string().optional(),
      requestType: z.enum(REQUEST_TYPE_VALUES).default('ACCESS'),
      status: z.enum(STATUS_VALUES).default('RECEIVED'),
      requesterName: z.string().max(512).optional().nullable(),
      requesterEmail: z.string().max(512).optional().nullable(),
      requesterDetails: z.string().max(4000).optional().nullable(),
      identityVerified: z.boolean().default(false),
      identityVerificationNote: z.string().max(4000).optional().nullable(),
      // Date-only ('YYYY-MM-DD') or full ISO string; optional on create.
      receivedAt: z.string().max(64).optional().nullable(),
      extended: z.boolean().default(false),
      extensionReason: z.string().max(4000).optional().nullable(),
      responseSummary: z.string().max(4000).optional().nullable(),
      refusalReason: z.string().max(4000).optional().nullable(),
      notes: z.string().max(4000).optional().nullable(),
    }),
  )
  .metadata({
    name: 'save-dsar-request',
    track: { event: 'save-dsar-request', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }
    const organizationId = session.activeOrganizationId;

    const clean = (v: string | null | undefined) => v?.trim() || null;

    // Ownership check on update — never mutate another org's row.
    let existing:
      | { id: string; organizationId: string; receivedAt: Date; fulfilledAt: Date | null }
      | null = null;
    if (parsedInput.id) {
      existing = await db.dsarRequest.findUnique({
        where: { id: parsedInput.id },
        select: {
          id: true,
          organizationId: true,
          receivedAt: true,
          fulfilledAt: true,
        },
      });
      if (!existing || existing.organizationId !== organizationId) {
        throw new Error('Request not found');
      }
    }

    // Resolve receivedAt: explicit input → existing → now (Art. 12(3) clock start).
    const parsedReceived = parsedInput.receivedAt
      ? new Date(parsedInput.receivedAt)
      : null;
    const received =
      parsedReceived && !Number.isNaN(parsedReceived.getTime())
        ? parsedReceived
        : (existing?.receivedAt ?? new Date());

    // dueAt = receivedAt + 1 month (Art. 12(3)).
    const dueAt = addMonths(received, 1);

    // Extension: Art. 12(3) allows two further months for complex/numerous requests.
    let extendedUntil: Date | null = null;
    let extensionReason: string | null = null;
    if (parsedInput.extended) {
      extensionReason = clean(parsedInput.extensionReason);
      if (!extensionReason) {
        throw new Error('An extension reason is required when extending the deadline.');
      }
      extendedUntil = addMonths(dueAt, 2);
    }

    // Stamp fulfilledAt once the request reaches a closing status.
    let fulfilledAt = existing?.fulfilledAt ?? null;
    if (CLOSING_STATUSES.has(parsedInput.status) && !fulfilledAt) {
      fulfilledAt = new Date();
    }

    const data = {
      requestType: parsedInput.requestType,
      status: parsedInput.status,
      requesterName: clean(parsedInput.requesterName),
      requesterEmail: clean(parsedInput.requesterEmail),
      requesterDetails: clean(parsedInput.requesterDetails),
      identityVerified: parsedInput.identityVerified,
      identityVerificationNote: clean(parsedInput.identityVerificationNote),
      receivedAt: received,
      dueAt,
      extended: parsedInput.extended,
      extendedUntil,
      extensionReason,
      fulfilledAt,
      responseSummary: clean(parsedInput.responseSummary),
      refusalReason: clean(parsedInput.refusalReason),
      notes: clean(parsedInput.notes),
    };

    if (parsedInput.id) {
      const updated = await db.dsarRequest.update({
        where: { id: parsedInput.id },
        data,
      });
      revalidatePath(DSAR_ROUTE, 'page');
      return { success: true, id: updated.id, action: 'updated' as const };
    }

    const created = await db.dsarRequest.create({
      data: { ...data, organizationId },
    });
    revalidatePath(DSAR_ROUTE, 'page');
    return { success: true, id: created.id, action: 'created' as const };
  });

export const deleteDsarRequestAction = authActionClient
  .inputSchema(z.object({ id: z.string().min(1) }))
  .metadata({
    name: 'delete-dsar-request',
    track: { event: 'delete-dsar-request', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }
    const existing = await db.dsarRequest.findUnique({
      where: { id: parsedInput.id },
      select: { id: true, organizationId: true },
    });
    if (!existing || existing.organizationId !== session.activeOrganizationId) {
      throw new Error('Request not found');
    }
    await db.dsarRequest.delete({ where: { id: parsedInput.id } });
    revalidatePath(DSAR_ROUTE, 'page');
    return { success: true };
  });
