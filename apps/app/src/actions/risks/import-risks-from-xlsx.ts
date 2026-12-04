'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { Departments, Impact, Likelihood, RiskCategory, RiskStatus, RiskTreatmentType } from '@db';
import { revalidatePath } from 'next/cache';
import { readXlsxFirstSheetRecords } from '@matproof/utils/xlsx';
import { z } from 'zod';

/**
 * Bulk-import Risks (Risikoregister) from XLSX. Used for migrating
 * Bitget-style existing risk registers into matproof on day 1 of the
 * pilot.
 *
 * Matching: `externalId` column is OPTIONAL. When present, matproof
 * remembers the mapping via the `treatmentStrategyDescription` prefix
 * (hack until v2 adds a proper `externalReference` column) and updates
 * on re-import. Without externalId, every row creates a new Risk.
 *
 * BSI threats: optional `bsiThreatCodes` column accepts comma-separated
 * codes like "G 0.25, G 0.18". Unknown codes are silently dropped.
 */

type ImportError = { rowNumber: number; title?: string; message: string };

const normalizeKey = (s: string): string => s.toLowerCase().replace(/[-_\s]+/g, '');

const LIKELIHOOD_SET = new Set(Object.values(Likelihood));
const IMPACT_SET = new Set(Object.values(Impact));
const CATEGORY_SET = new Set(Object.values(RiskCategory));
const DEPARTMENT_SET = new Set(Object.values(Departments));
const TREATMENT_SET = new Set(Object.values(RiskTreatmentType));
const STATUS_SET = new Set(Object.values(RiskStatus));

const pickEnum = <T extends string>(value: unknown, set: Set<T>, fallback: T): T => {
  if (typeof value !== 'string') return fallback;
  const v = value.trim().toLowerCase();
  return set.has(v as T) ? (v as T) : fallback;
};

export const importRisksFromXlsxAction = authActionClient
  .inputSchema(z.object({ fileName: z.string(), fileData: z.string() }))
  .metadata({
    name: 'import-risks-from-xlsx',
    track: { event: 'import-risks-from-xlsx', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) throw new Error('No active organization');
    const organizationId = session.activeOrganizationId;

    const buffer = Buffer.from(parsedInput.fileData, 'base64');
    let rows: Record<string, unknown>[];
    try {
      rows = await readXlsxFirstSheetRecords(buffer);
    } catch (error) {
      // Keep the existing caller-facing contract: an empty workbook reports
      // itself; anything else (corrupt archive, oversized expansion, a file
      // that is not a spreadsheet at all) is an invalid file.
      if (error instanceof Error && error.message === 'XLSX file has no sheets') {
        throw error;
      }
      throw new Error('Invalid XLSX file');
    }

    if (rows.length === 0) {
      return { success: true, created: 0, updated: 0, skipped: 0, errors: [] };
    }

    const normalized = rows.map((row) => {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(row)) out[normalizeKey(k)] = v;
      return out;
    });

    // Preload BSI threats so we can attach by code
    const bsiThreats = await db.bsiThreatCatalog.findMany({
      select: { id: true, code: true },
    });
    const threatByCode = new Map(
      bsiThreats.map((t) => [t.code.replace(/\s+/g, '').toUpperCase(), t.id]),
    );

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: ImportError[] = [];

    for (let i = 0; i < normalized.length; i++) {
      const row = normalized[i];
      const excelRowNumber = i + 2;
      const title = typeof row.title === 'string' ? row.title.trim() : '';
      const description = typeof row.description === 'string' ? row.description.trim() : '';

      if (!title && !description) {
        skipped++;
        continue;
      }
      if (!title) {
        errors.push({
          rowNumber: excelRowNumber,
          message: `Row ${excelRowNumber}: 'title' is required`,
        });
        skipped++;
        continue;
      }

      const externalId =
        typeof row.externalid === 'string' && row.externalid.trim() ? row.externalid.trim() : null;
      const userTreatment =
        typeof row.treatmentstrategydescription === 'string'
          ? row.treatmentstrategydescription.trim()
          : '';
      // Encode externalId in the treatment description so re-imports can match it
      const treatmentStrategyDescription = externalId
        ? `[import:${externalId}] ${userTreatment}`.trim()
        : userTreatment || null;

      // Parse BSI threat codes
      const threatIds: string[] = [];
      if (typeof row.bsithreatcodes === 'string' && row.bsithreatcodes.trim()) {
        const codes = row.bsithreatcodes
          .split(/[,;]/)
          .map((c) => c.trim().replace(/\s+/g, '').toUpperCase())
          .filter(Boolean);
        for (const c of codes) {
          const id = threatByCode.get(c);
          if (id) threatIds.push(id);
        }
      }

      const data = {
        title,
        description: description || title, // description required by schema
        category: pickEnum(row.category, CATEGORY_SET, RiskCategory.other),
        department: pickEnum(row.department, DEPARTMENT_SET, Departments.none),
        likelihood: pickEnum(row.likelihood, LIKELIHOOD_SET, Likelihood.very_unlikely),
        impact: pickEnum(row.impact, IMPACT_SET, Impact.insignificant),
        residualLikelihood: pickEnum(
          row.residuallikelihood,
          LIKELIHOOD_SET,
          Likelihood.very_unlikely,
        ),
        residualImpact: pickEnum(row.residualimpact, IMPACT_SET, Impact.insignificant),
        treatmentStrategy: pickEnum(row.treatmentstrategy, TREATMENT_SET, RiskTreatmentType.accept),
        treatmentStrategyDescription,
        status: pickEnum(row.status, STATUS_SET, RiskStatus.open),
      };

      try {
        // Look up by externalId-prefix on existing risks for this org
        let existingId: string | null = null;
        if (externalId) {
          const existing = await db.risk.findFirst({
            where: {
              organizationId,
              treatmentStrategyDescription: { startsWith: `[import:${externalId}]` },
            },
            select: { id: true },
          });
          existingId = existing?.id ?? null;
        }

        if (existingId) {
          await db.risk.update({
            where: { id: existingId },
            data: {
              ...data,
              bsiThreats: { set: threatIds.map((id) => ({ id })) },
            },
          });
          updated++;
        } else {
          await db.risk.create({
            data: {
              ...data,
              organizationId,
              bsiThreats:
                threatIds.length > 0 ? { connect: threatIds.map((id) => ({ id })) } : undefined,
            },
          });
          created++;
        }
      } catch (e) {
        errors.push({
          rowNumber: excelRowNumber,
          title,
          message: `Row ${excelRowNumber} (${title}): ${e instanceof Error ? e.message : String(e)}`,
        });
        skipped++;
      }
    }

    revalidatePath(`/[locale]/(app)/[orgId]/risk`, 'page');

    return { success: true, created, updated, skipped, errors };
  });
