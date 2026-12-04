'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

// CIA classification of a personal data breach (Art. 4(12) / EDPB guidance).
const BREACH_TYPE_VALUES = [
  'CONFIDENTIALITY',
  'INTEGRITY',
  'AVAILABILITY',
] as const;

// Breach lifecycle state machine.
const STATUS_VALUES = [
  'DETECTED',
  'UNDER_ASSESSMENT',
  'CONTAINED',
  'AUTHORITY_NOTIFIED',
  'DATA_SUBJECTS_NOTIFIED',
  'NO_NOTIFICATION_REQUIRED',
  'CLOSED',
] as const;

// Risk to the rights and freedoms of data subjects.
const RISK_LEVEL_VALUES = ['HIGH', 'MEDIUM', 'LOW'] as const;

const BREACH_ROUTE = `/[locale]/(app)/[orgId]/privacy/breach`;

// Art. 33(1): notify the supervisory authority without undue delay and, where
// feasible, within 72 hours of becoming aware of the breach.
const AUTHORITY_DEADLINE_MS = 72 * 60 * 60 * 1000;

const parseDate = (v: string | null | undefined): Date | null => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const saveBreachIncidentAction = authActionClient
  .inputSchema(
    z.object({
      id: z.string().optional(),
      reference: z.string().max(512).optional().nullable(),
      title: z.string().min(1).max(1024),
      status: z.enum(STATUS_VALUES).default('DETECTED'),
      breachType: z.enum(BREACH_TYPE_VALUES).default('CONFIDENTIALITY'),
      description: z.string().max(8000).optional().nullable(),
      // Date-only ('YYYY-MM-DD') or full ISO string.
      occurredAt: z.string().max(64).optional().nullable(),
      discoveredAt: z.string().max(64).optional().nullable(),
      // Affected scope (Art. 33(3)(a)).
      dataSubjectCategories: z.array(z.string()).optional().default([]),
      approxDataSubjects: z.number().int().nonnegative().optional().nullable(),
      dataCategories: z.array(z.string()).optional().default([]),
      approxRecords: z.number().int().nonnegative().optional().nullable(),
      // Consequences & remediation (Art. 33(3)(c)(d)).
      likelyConsequences: z.string().max(8000).optional().nullable(),
      measuresTaken: z.string().max(8000).optional().nullable(),
      dpoContact: z.string().max(1024).optional().nullable(),
      // Risk assessment.
      riskLevel: z.enum(RISK_LEVEL_VALUES).default('MEDIUM'),
      riskAssessment: z.string().max(8000).optional().nullable(),
      // Art. 33 — supervisory authority notification.
      authorityNotificationRequired: z.boolean().default(true),
      authorityNotifiedAt: z.string().max(64).optional().nullable(),
      supervisoryAuthority: z.string().max(1024).optional().nullable(),
      authorityReference: z.string().max(1024).optional().nullable(),
      authorityDelayReason: z.string().max(8000).optional().nullable(),
      // Art. 34 — communication to data subjects.
      dataSubjectsNotificationRequired: z.boolean().default(false),
      dataSubjectsNotifiedAt: z.string().max(64).optional().nullable(),
      dataSubjectsNotificationMethod: z.string().max(1024).optional().nullable(),
      dataSubjectsExemption: z.string().max(8000).optional().nullable(),
      notes: z.string().max(8000).optional().nullable(),
    }),
  )
  .metadata({
    name: 'save-breach-incident',
    track: { event: 'save-breach-incident', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }
    const organizationId = session.activeOrganizationId;

    const clean = (v: string | null | undefined) => v?.trim() || null;
    const cleanArray = (v: string[] | undefined) =>
      (v ?? []).map((s) => s.trim()).filter((s) => s.length > 0);

    // Ownership check on update — never mutate another org's row.
    let existing:
      | {
          id: string;
          organizationId: string;
          discoveredAt: Date;
          authorityNotifiedAt: Date | null;
          dataSubjectsNotifiedAt: Date | null;
        }
      | null = null;
    if (parsedInput.id) {
      existing = await db.breachIncident.findUnique({
        where: { id: parsedInput.id },
        select: {
          id: true,
          organizationId: true,
          discoveredAt: true,
          authorityNotifiedAt: true,
          dataSubjectsNotifiedAt: true,
        },
      });
      if (!existing || existing.organizationId !== organizationId) {
        throw new Error('Incident not found');
      }
    }

    // Resolve discoveredAt: explicit input → existing → now (starts the 72h clock).
    const discovered =
      parseDate(parsedInput.discoveredAt) ??
      existing?.discoveredAt ??
      new Date();

    // authorityDeadline = discoveredAt + 72h (Art. 33(1)). Recomputed from the
    // resolved discoveredAt so the clock stays consistent but doesn't drift.
    const authorityDeadline = new Date(
      discovered.getTime() + AUTHORITY_DEADLINE_MS,
    );

    // Stamp notification timestamps when the status crosses that milestone.
    let authorityNotifiedAt =
      parseDate(parsedInput.authorityNotifiedAt) ??
      existing?.authorityNotifiedAt ??
      null;
    if (parsedInput.status === 'AUTHORITY_NOTIFIED' && !authorityNotifiedAt) {
      authorityNotifiedAt = new Date();
    }

    let dataSubjectsNotifiedAt =
      parseDate(parsedInput.dataSubjectsNotifiedAt) ??
      existing?.dataSubjectsNotifiedAt ??
      null;
    if (
      parsedInput.status === 'DATA_SUBJECTS_NOTIFIED' &&
      !dataSubjectsNotifiedAt
    ) {
      dataSubjectsNotifiedAt = new Date();
    }

    const data = {
      reference: clean(parsedInput.reference),
      title: parsedInput.title.trim(),
      status: parsedInput.status,
      breachType: parsedInput.breachType,
      description: clean(parsedInput.description),
      occurredAt: parseDate(parsedInput.occurredAt),
      discoveredAt: discovered,
      authorityDeadline,
      dataSubjectCategories: cleanArray(parsedInput.dataSubjectCategories),
      approxDataSubjects: parsedInput.approxDataSubjects ?? null,
      dataCategories: cleanArray(parsedInput.dataCategories),
      approxRecords: parsedInput.approxRecords ?? null,
      likelyConsequences: clean(parsedInput.likelyConsequences),
      measuresTaken: clean(parsedInput.measuresTaken),
      dpoContact: clean(parsedInput.dpoContact),
      riskLevel: parsedInput.riskLevel,
      riskAssessment: clean(parsedInput.riskAssessment),
      authorityNotificationRequired: parsedInput.authorityNotificationRequired,
      authorityNotifiedAt,
      supervisoryAuthority: clean(parsedInput.supervisoryAuthority),
      authorityReference: clean(parsedInput.authorityReference),
      authorityDelayReason: clean(parsedInput.authorityDelayReason),
      dataSubjectsNotificationRequired:
        parsedInput.dataSubjectsNotificationRequired,
      dataSubjectsNotifiedAt,
      dataSubjectsNotificationMethod: clean(
        parsedInput.dataSubjectsNotificationMethod,
      ),
      dataSubjectsExemption: clean(parsedInput.dataSubjectsExemption),
      notes: clean(parsedInput.notes),
    };

    if (parsedInput.id) {
      const updated = await db.breachIncident.update({
        where: { id: parsedInput.id },
        data,
      });
      revalidatePath(BREACH_ROUTE, 'page');
      return { success: true, id: updated.id, action: 'updated' as const };
    }

    const created = await db.breachIncident.create({
      data: { ...data, organizationId },
    });
    revalidatePath(BREACH_ROUTE, 'page');
    return { success: true, id: created.id, action: 'created' as const };
  });

export const deleteBreachIncidentAction = authActionClient
  .inputSchema(z.object({ id: z.string().min(1) }))
  .metadata({
    name: 'delete-breach-incident',
    track: { event: 'delete-breach-incident', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }
    const existing = await db.breachIncident.findUnique({
      where: { id: parsedInput.id },
      select: { id: true, organizationId: true },
    });
    if (!existing || existing.organizationId !== session.activeOrganizationId) {
      throw new Error('Incident not found');
    }
    await db.breachIncident.delete({ where: { id: parsedInput.id } });
    revalidatePath(BREACH_ROUTE, 'page');
    return { success: true };
  });
