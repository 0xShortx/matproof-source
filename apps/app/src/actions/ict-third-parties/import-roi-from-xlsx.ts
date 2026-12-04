'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { readXlsxFirstSheetRecords } from '@matproof/utils/xlsx';
import { z } from 'zod';

/**
 * Bulk-import ICT Third-Party Arrangements (RoI) from XLSX.
 *
 * Vendors are matched by case-insensitive `vendorName` against existing
 * Vendor rows in this org. Rows whose vendorName has no match are
 * SKIPPED with a warning — we don't auto-create vendors here because
 * the Vendor module captures fields (contacts, ESG, contracts) that
 * the RoI XLSX doesn't carry. Operators add vendors in the Vendors
 * module first, then bulk-import arrangements.
 *
 * Existing arrangements (matched by `referenceNumber` per org) are
 * UPDATED. New referenceNumbers create new rows. Idempotent.
 */

type ImportError = {
  rowNumber: number;
  referenceNumber?: string;
  message: string;
};

const SUBSTITUTABILITY_VALUES = new Set([
  'highly_substitutable',
  'substitutable',
  'not_substitutable',
  'not_assessed',
]);

const truthy = (v: unknown): boolean => {
  if (v === true) return true;
  if (typeof v !== 'string') return false;
  const s = v.trim().toLowerCase();
  return ['yes', 'true', '1', 'ja', 'oui', 'sí', 'si', 'x'].includes(s);
};

const normalizeKey = (s: string): string => s.toLowerCase().replace(/[-_\s]+/g, '');

const parseDate = (v: unknown): Date | null => {
  if (v == null || v === '') return null;
  if (v instanceof Date) return v;
  if (typeof v === 'number') {
    // Excel serial date (days since 1900-01-01, 1900-leap-bug-adjusted)
    const ms = (v - 25569) * 86400 * 1000;
    return new Date(ms);
  }
  if (typeof v === 'string') {
    const d = new Date(v);
    if (!isNaN(d.getTime())) return d;
  }
  return null;
};

const parseInt0 = (v: unknown): number | null => {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Math.floor(v);
  if (typeof v === 'string') {
    const n = parseInt(v, 10);
    if (!isNaN(n)) return n;
  }
  return null;
};

export const importRoiFromXlsxAction = authActionClient
  .inputSchema(
    z.object({
      fileName: z.string(),
      fileData: z.string(),
    }),
  )
  .metadata({
    name: 'import-roi-from-xlsx',
    track: { event: 'import-roi-from-xlsx', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }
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

    // Normalize column keys
    const normalized = rows.map((row) => {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(row)) {
        out[normalizeKey(k)] = v;
      }
      return out;
    });

    // Preload vendors (lookup by case-insensitive name)
    const vendors = await db.vendor.findMany({
      where: { organizationId },
      select: { id: true, name: true },
    });
    const vendorByName = new Map<string, string>(
      vendors.map((v) => [v.name.trim().toLowerCase(), v.id]),
    );

    // Preload existing arrangements (idempotent upsert by referenceNumber)
    const existingRefs = await db.ictThirdPartyArrangement.findMany({
      where: { organizationId },
      select: { id: true, referenceNumber: true },
    });
    const existingByRef = new Map(existingRefs.map((a) => [a.referenceNumber, a.id]));

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: ImportError[] = [];

    for (let i = 0; i < normalized.length; i++) {
      const row = normalized[i];
      const excelRowNumber = i + 2;

      const referenceNumber =
        typeof row.referencenumber === 'string' ? row.referencenumber.trim() : '';
      const vendorName = typeof row.vendorname === 'string' ? row.vendorname.trim() : '';

      if (!referenceNumber && !vendorName) {
        skipped++;
        continue;
      }

      if (!referenceNumber) {
        errors.push({
          rowNumber: excelRowNumber,
          message: `Row ${excelRowNumber}: 'referenceNumber' is required`,
        });
        skipped++;
        continue;
      }
      if (!vendorName) {
        errors.push({
          rowNumber: excelRowNumber,
          referenceNumber,
          message: `Row ${excelRowNumber} (${referenceNumber}): 'vendorName' is required`,
        });
        skipped++;
        continue;
      }

      const vendorId = vendorByName.get(vendorName.toLowerCase());
      if (!vendorId) {
        errors.push({
          rowNumber: excelRowNumber,
          referenceNumber,
          message: `Row ${excelRowNumber} (${referenceNumber}): vendor '${vendorName}' not found — create the vendor first`,
        });
        skipped++;
        continue;
      }

      const substitutabilityRaw =
        typeof row.substitutability === 'string' ? row.substitutability.trim().toLowerCase() : null;
      const substitutability =
        substitutabilityRaw && SUBSTITUTABILITY_VALUES.has(substitutabilityRaw)
          ? substitutabilityRaw
          : null;

      const data = {
        vendorId,
        referenceNumber,
        functionIdentifier:
          typeof row.functionidentifier === 'string' ? row.functionidentifier.trim() || null : null,
        ictServiceType:
          typeof row.ictservicetype === 'string' ? row.ictservicetype.trim() || null : null,
        functionDescription:
          typeof row.functiondescription === 'string'
            ? row.functiondescription.trim() || null
            : null,
        contractStartDate: parseDate(row.contractstartdate),
        contractEndDate: parseDate(row.contractenddate),
        contractAutoRenewal: truthy(row.contractautorenewal),
        contractNoticeDays: parseInt0(row.contractnoticedays),
        contractCountry:
          typeof row.contractcountry === 'string' && row.contractcountry.trim()
            ? row.contractcountry.trim().toUpperCase().slice(0, 2)
            : null,
        supportsCif: truthy(row.supportscif),
        substitutability,
        substitutabilityReason:
          typeof row.substitutabilityreason === 'string'
            ? row.substitutabilityreason.trim() || null
            : null,
        hasExitStrategy: truthy(row.hasexitstrategy),
        exitStrategyLastTestedAt: parseDate(row.exitstrategylasttestedat),
        subcontractorSummary:
          typeof row.subcontractorsummary === 'string'
            ? row.subcontractorsummary.trim() || null
            : null,
        isDiscontinued: truthy(row.isdiscontinued),
        discontinuationDate: parseDate(row.discontinuationdate),
        discontinuationReason:
          typeof row.discontinuationreason === 'string'
            ? row.discontinuationreason.trim() || null
            : null,
        notes: typeof row.notes === 'string' ? row.notes.trim() || null : null,
      };

      try {
        const existingId = existingByRef.get(referenceNumber);
        if (existingId) {
          await db.ictThirdPartyArrangement.update({ where: { id: existingId }, data });
          updated++;
        } else {
          await db.ictThirdPartyArrangement.create({ data: { ...data, organizationId } });
          created++;
        }
      } catch (e) {
        errors.push({
          rowNumber: excelRowNumber,
          referenceNumber,
          message: `Row ${excelRowNumber} (${referenceNumber}): ${e instanceof Error ? e.message : String(e)}`,
        });
        skipped++;
      }
    }

    revalidatePath(`/[locale]/(app)/[orgId]/security/ict-third-parties`, 'page');

    return { success: true, created, updated, skipped, errors };
  });
