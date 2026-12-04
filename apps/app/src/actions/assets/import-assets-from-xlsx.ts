'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { AssetType, SchutzbedarfDerivation, SchutzbedarfLevel } from '@db';
import { revalidatePath } from 'next/cache';
import { readXlsxFirstSheetRecords } from '@matproof/utils/xlsx';
import { z } from 'zod';

/**
 * Bulk-import Assets from an uploaded XLSX file.
 *
 * Expected sheet shape (first row = headers, case-insensitive):
 *   code | name | description | type | informationDomain |
 *   confidentialityRating | integrityRating | availabilityRating |
 *   confidentialityJustification | integrityJustification |
 *   availabilityJustification
 *
 * Only `code` and `name` are required per row. Missing ratings default
 * to "normal". The `type` column accepts either the AssetType enum
 * value (e.g. "BUSINESS_PROCESS") or German synonyms (e.g.
 * "Geschäftsprozess", "Anwendung", "IT-System").
 *
 * Returns a summary: created, updated, skipped (with reasons).
 * Existing assets with the same `code` are UPDATED (idempotent re-runs).
 */
const TYPE_SYNONYMS: Record<string, AssetType> = {
  // Canonical enum
  business_process: AssetType.BUSINESS_PROCESS,
  application: AssetType.APPLICATION,
  it_system: AssetType.IT_SYSTEM,
  information: AssetType.INFORMATION,
  room: AssetType.ROOM,
  personnel: AssetType.PERSONNEL,
  communication: AssetType.COMMUNICATION,
  other: AssetType.OTHER,
  // German synonyms
  geschäftsprozess: AssetType.BUSINESS_PROCESS,
  geschaeftsprozess: AssetType.BUSINESS_PROCESS,
  prozess: AssetType.BUSINESS_PROCESS,
  anwendung: AssetType.APPLICATION,
  app: AssetType.APPLICATION,
  'it-system': AssetType.IT_SYSTEM,
  itsystem: AssetType.IT_SYSTEM,
  system: AssetType.IT_SYSTEM,
  datenart: AssetType.INFORMATION,
  daten: AssetType.INFORMATION,
  raum: AssetType.ROOM,
  personal: AssetType.PERSONNEL,
  kommunikation: AssetType.COMMUNICATION,
  kommunikationsverbindung: AssetType.COMMUNICATION,
  sonstiges: AssetType.OTHER,
};

const RATING_SYNONYMS: Record<string, SchutzbedarfLevel> = {
  normal: SchutzbedarfLevel.normal,
  niedrig: SchutzbedarfLevel.normal,
  low: SchutzbedarfLevel.normal,
  hoch: SchutzbedarfLevel.hoch,
  high: SchutzbedarfLevel.hoch,
  'sehr hoch': SchutzbedarfLevel.sehr_hoch,
  sehr_hoch: SchutzbedarfLevel.sehr_hoch,
  'sehr-hoch': SchutzbedarfLevel.sehr_hoch,
  sehrhoch: SchutzbedarfLevel.sehr_hoch,
  'very high': SchutzbedarfLevel.sehr_hoch,
  critical: SchutzbedarfLevel.sehr_hoch,
};

function normalizeKey(s: string): string {
  return s
    .toLowerCase()
    .replace(/[-_\s]+/g, '_')
    .trim();
}

function parseType(value: unknown): AssetType {
  if (typeof value !== 'string') return AssetType.OTHER;
  const key = normalizeKey(value);
  return TYPE_SYNONYMS[key] ?? AssetType.OTHER;
}

function parseRating(value: unknown): SchutzbedarfLevel | null {
  if (value == null || value === '') return null;
  if (typeof value !== 'string') return null;
  const key = value.toLowerCase().trim();
  return RATING_SYNONYMS[key] ?? null;
}

type ImportError = {
  rowNumber: number; // 1-based, matches what the user sees in Excel
  code?: string;
  message: string;
};

export const importAssetsFromXlsxAction = authActionClient
  .inputSchema(
    z.object({
      fileName: z.string(),
      fileData: z.string(), // base64-encoded XLSX content
    }),
  )
  .metadata({
    name: 'import-assets-from-xlsx',
    track: { event: 'import-assets-from-xlsx', channel: 'server' },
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
      return {
        success: true,
        created: 0,
        updated: 0,
        skipped: 0,
        errors: [],
      };
    }

    // Normalize column keys (header row from XLSX may have any casing/spacing)
    const normalizedRows = rows.map((row) => {
      const out: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(row)) {
        out[normalizeKey(key)] = value;
      }
      return out;
    });

    // Preload existing assets by code for upsert decisions
    const codes = normalizedRows
      .map((r) => (typeof r.code === 'string' ? r.code.trim() : ''))
      .filter((c): c is string => c.length > 0);
    const existingByCode = new Map<string, { id: string }>(
      (
        await db.asset.findMany({
          where: { organizationId, code: { in: codes } },
          select: { id: true, code: true },
        })
      ).map((a) => [a.code, { id: a.id }]),
    );

    // Preload information domains (lookup by code)
    const domainsByCode = new Map<string, { id: string }>(
      (
        await db.informationDomain.findMany({
          where: { organizationId },
          select: { id: true, code: true },
        })
      ).map((d) => [d.code, { id: d.id }]),
    );

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: ImportError[] = [];

    for (let i = 0; i < normalizedRows.length; i++) {
      const row = normalizedRows[i];
      // XLSX row 1 = headers, so data rows start at Excel row 2
      const excelRowNumber = i + 2;
      const codeRaw = row.code;
      const nameRaw = row.name;
      const code = typeof codeRaw === 'string' ? codeRaw.trim() : '';
      const name = typeof nameRaw === 'string' ? nameRaw.trim() : '';

      if (!code && !name) {
        // Blank row — skip silently
        skipped++;
        continue;
      }

      if (!code || !name) {
        errors.push({
          rowNumber: excelRowNumber,
          code: code || undefined,
          message: `Row ${excelRowNumber}: 'code' and 'name' are both required`,
        });
        skipped++;
        continue;
      }

      const informationDomainCode =
        typeof row.informationdomain === 'string' ? row.informationdomain.trim() : '';
      const informationDomainId = informationDomainCode
        ? (domainsByCode.get(informationDomainCode)?.id ?? null)
        : null;

      if (informationDomainCode && !informationDomainId) {
        errors.push({
          rowNumber: excelRowNumber,
          code,
          message: `Row ${excelRowNumber}: Informationsverbund code '${informationDomainCode}' not found — asset created without domain`,
        });
        // Soft warning: we still create the asset, just without the domain link
      }

      const data = {
        code,
        name,
        description:
          typeof row.description === 'string' && row.description.trim()
            ? row.description.trim()
            : null,
        type: parseType(row.type),
        informationDomainId,
        confidentialityRating: parseRating(row.confidentialityrating) ?? SchutzbedarfLevel.normal,
        integrityRating: parseRating(row.integrityrating) ?? SchutzbedarfLevel.normal,
        availabilityRating: parseRating(row.availabilityrating) ?? SchutzbedarfLevel.normal,
        confidentialityJustification:
          typeof row.confidentialityjustification === 'string'
            ? row.confidentialityjustification.trim() || null
            : null,
        integrityJustification:
          typeof row.integrityjustification === 'string'
            ? row.integrityjustification.trim() || null
            : null,
        availabilityJustification:
          typeof row.availabilityjustification === 'string'
            ? row.availabilityjustification.trim() || null
            : null,
        confidentialityDerivation: SchutzbedarfDerivation.keine,
        integrityDerivation: SchutzbedarfDerivation.keine,
        availabilityDerivation: SchutzbedarfDerivation.keine,
      };

      try {
        const existing = existingByCode.get(code);
        if (existing) {
          await db.asset.update({ where: { id: existing.id }, data });
          updated++;
        } else {
          await db.asset.create({ data: { ...data, organizationId } });
          created++;
        }
      } catch (e) {
        errors.push({
          rowNumber: excelRowNumber,
          code,
          message: `Row ${excelRowNumber}: ${e instanceof Error ? e.message : String(e)}`,
        });
        skipped++;
      }
    }

    revalidatePath(`/[locale]/(app)/[orgId]/assets`, 'page');

    return {
      success: true,
      created,
      updated,
      skipped,
      errors,
    };
  });
