'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { readXlsxFirstSheetRecords } from '@matproof/utils/xlsx';
import { z } from 'zod';

type ImportError = { rowNumber: number; code?: string; message: string };

const normalizeKey = (s: string): string => s.toLowerCase().replace(/[-_\s]+/g, '');

export const importInformationDomainsFromXlsxAction = authActionClient
  .inputSchema(z.object({ fileName: z.string(), fileData: z.string() }))
  .metadata({
    name: 'import-information-domains-from-xlsx',
    track: { event: 'import-information-domains-from-xlsx', channel: 'server' },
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

    const existing = await db.informationDomain.findMany({
      where: { organizationId },
      select: { id: true, code: true },
    });
    const existingByCode = new Map(existing.map((d) => [d.code, d.id]));

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: ImportError[] = [];

    for (let i = 0; i < normalized.length; i++) {
      const row = normalized[i];
      const excelRowNumber = i + 2;
      const code = typeof row.code === 'string' ? row.code.trim() : '';
      const name = typeof row.name === 'string' ? row.name.trim() : '';

      if (!code && !name) {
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

      const data = {
        code,
        name,
        description: typeof row.description === 'string' ? row.description.trim() || null : null,
      };

      try {
        const existingId = existingByCode.get(code);
        if (existingId) {
          await db.informationDomain.update({ where: { id: existingId }, data });
          updated++;
        } else {
          await db.informationDomain.create({ data: { ...data, organizationId } });
          created++;
        }
      } catch (e) {
        errors.push({
          rowNumber: excelRowNumber,
          code,
          message: `Row ${excelRowNumber} (${code}): ${e instanceof Error ? e.message : String(e)}`,
        });
        skipped++;
      }
    }

    revalidatePath(`/[locale]/(app)/[orgId]/information-domains`, 'page');
    return { success: true, created, updated, skipped, errors };
  });
