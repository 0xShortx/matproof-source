'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const ROPA_ROUTE = `/[locale]/(app)/[orgId]/privacy/ropa`;

/**
 * DPIA suggestion shape (subset we consume). Mirrors the AI DPIA generator
 * output persisted on Organization.dpiaSuggestion. Lenient by design — the
 * JSON is model-generated, so we accept partials and skip missing pieces.
 */
const DpiaSuggestionSchema = z.object({
  processingActivities: z
    .array(
      z.object({
        name: z.string(),
        purpose: z.string().optional().nullable(),
        legalBasis: z.string().optional().nullable(),
        legalBasisJustification: z.string().optional().nullable(),
        dataCategories: z.array(z.string()).optional().nullable(),
        dataSubjects: z.array(z.string()).optional().nullable(),
        specialCategories: z.boolean().optional().nullable(),
        retentionPeriod: z.string().optional().nullable(),
        riskLevel: z.string().optional().nullable(),
      }),
    )
    .optional()
    .nullable(),
  thirdCountryTransfers: z
    .array(
      z.object({
        destination: z.string().optional().nullable(),
        transferMechanism: z.string().optional().nullable(),
        additionalSafeguards: z.array(z.string()).optional().nullable(),
      }),
    )
    .optional()
    .nullable(),
  technicalMeasures: z.array(z.string()).optional().nullable(),
  organizationalMeasures: z.array(z.string()).optional().nullable(),
});

const LEGAL_BASIS_VALUES = [
  'CONSENT',
  'CONTRACT',
  'LEGAL_OBLIGATION',
  'VITAL_INTERESTS',
  'PUBLIC_INTEREST',
  'LEGITIMATE_INTERESTS',
] as const;

type RopaLegalBasisValue = (typeof LEGAL_BASIS_VALUES)[number];

function mapLegalBasis(raw: string | null | undefined): RopaLegalBasisValue | null {
  if (!raw) return null;
  const upper = raw.trim().toUpperCase();
  return (LEGAL_BASIS_VALUES as readonly string[]).includes(upper)
    ? (upper as RopaLegalBasisValue)
    : null;
}

export const seedRopaFromDpiaAction = authActionClient
  .inputSchema(z.object({}))
  .metadata({
    name: 'seed-ropa-from-dpia',
    track: { event: 'seed-ropa-from-dpia', channel: 'server' },
  })
  .action(async ({ ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }
    const organizationId = session.activeOrganizationId;

    // Guard against duplication — never seed twice.
    const existingCount = await db.ropaRecord.count({
      where: { organizationId },
    });
    if (existingCount > 0) {
      return {
        success: true,
        seeded: 0 as number,
        skipped: true as const,
        message: 'Records already exist — seeding skipped to avoid duplicates.',
      };
    }

    const org = await db.organization.findUnique({
      where: { id: organizationId },
      select: { dpiaSuggestion: true },
    });

    const parsed = DpiaSuggestionSchema.safeParse(org?.dpiaSuggestion);
    const processingActivities = parsed.success
      ? parsed.data.processingActivities
      : null;
    if (!parsed.success || !processingActivities?.length) {
      return {
        success: true,
        seeded: 0 as number,
        skipped: true as const,
        message: 'No AI DPIA suggestion with processing activities to seed from.',
      };
    }

    const dpia = parsed.data;

    // Top-level measures + transfers apply to every seeded record.
    const technicalMeasures = (dpia.technicalMeasures ?? []).filter(Boolean);
    const organizationalMeasures = (dpia.organizationalMeasures ?? []).filter(Boolean);

    const transfers = dpia.thirdCountryTransfers ?? [];
    const transfersOutsideEea = transfers.length > 0;
    const transferDestinations = transfers
      .map((t) => t.destination?.trim())
      .filter((d): d is string => !!d);
    const transferSafeguards =
      transfers
        .flatMap((t) => [
          t.transferMechanism?.trim(),
          ...(t.additionalSafeguards ?? []).map((s) => s.trim()),
        ])
        .filter((s): s is string => !!s)
        .join('; ') || null;

    const rows = processingActivities.map((a) => ({
      organizationId,
      role: 'CONTROLLER' as const,
      status: 'DRAFT' as const,
      seededFromDpia: true,
      activityName: a.name.trim(),
      purpose: a.purpose?.trim() || null,
      legalBasis: mapLegalBasis(a.legalBasis),
      legalBasisNote: a.legalBasisJustification?.trim() || null,
      dataSubjectCategories: (a.dataSubjects ?? []).map((s) => s.trim()).filter(Boolean),
      dataCategories: (a.dataCategories ?? []).map((s) => s.trim()).filter(Boolean),
      specialCategories: a.specialCategories ?? false,
      retentionPeriod: a.retentionPeriod?.trim() || null,
      technicalMeasures,
      organizationalMeasures,
      transfersOutsideEea,
      transferDestinations,
      transferSafeguards,
    }));

    const result = await db.ropaRecord.createMany({ data: rows });

    revalidatePath(ROPA_ROUTE, 'page');
    return {
      success: true,
      seeded: result.count,
      skipped: false as const,
      message: `Seeded ${result.count} record(s) from the AI DPIA.`,
    };
  });
