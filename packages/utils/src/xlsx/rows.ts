import type ExcelJS from 'exceljs';
import { xlsxRowCells, type XlsxBooleanStyle } from './cell-text';
import { loadXlsxWorkbook } from './load-xlsx';

export interface XlsxSheetRows {
  name: string;
  /**
   * Row-major cell text, blank cells as ''. Deliberately mirrors what
   * `XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' })` returned,
   * so the extraction and import code built on that shape keeps working
   * unchanged after the move off the `xlsx` package.
   */
  rows: string[][];
}

/**
 * Reads every sheet as plain rows. Goes through `loadXlsxWorkbook`, so the
 * zip-bomb limit and the dataValidations strip both apply — callers must not
 * reach for a raw workbook loader instead.
 */
export async function readXlsxSheetRows(
  data: Uint8Array,
  booleanStyle: XlsxBooleanStyle = 'js',
): Promise<XlsxSheetRows[]> {
  const workbook = await loadXlsxWorkbook(data);
  const sheets: XlsxSheetRows[] = [];

  workbook.eachSheet((worksheet: ExcelJS.Worksheet) => {
    const rows: string[][] = [];
    worksheet.eachRow({ includeEmpty: true }, (row: ExcelJS.Row) => {
      rows.push(xlsxRowCells(row, booleanStyle));
    });
    sheets.push({ name: worksheet.name, rows });
  });

  return sheets;
}

/**
 * Reads the first worksheet as header-keyed records.
 *
 * Mirrors the shape importers previously got from
 * `XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: null, raw: false })`:
 * row 1 supplies the keys, every later row becomes one object, blank cells are
 * `null`, and values arrive as strings. Duplicate headers are suffixed
 * (`Name`, `Name_1`) and blank headers become `__EMPTY`/`__EMPTY_1`, matching
 * the old library so downstream key normalization behaves the same.
 *
 * Throws 'XLSX file has no sheets' when the workbook is empty, so callers keep
 * their existing error contract.
 */
export async function readXlsxFirstSheetRecords(
  data: Uint8Array,
): Promise<Record<string, unknown>[]> {
  const workbook = await loadXlsxWorkbook(data);

  const worksheet = workbook.worksheets[0];
  if (!worksheet) throw new Error('XLSX file has no sheets');

  const rows: string[][] = [];
  worksheet.eachRow({ includeEmpty: true }, (row: ExcelJS.Row) => {
    // 'excel' so booleans render TRUE/FALSE, the way `raw: false` did.
    rows.push(xlsxRowCells(row, 'excel'));
  });

  const headerRow = rows[0];
  if (!headerRow) return [];

  const headers = buildHeaderKeys(headerRow);

  return rows.slice(1).flatMap((cells) => {
    // sheet_to_json drops rows with no data at all rather than emitting an
    // all-null record.
    if (!cells.some((cell) => cell !== '')) return [];

    const record: Record<string, unknown> = {};
    headers.forEach((key, index) => {
      const cell = cells[index];
      record[key] = cell === undefined || cell === '' ? null : cell;
    });
    return [record];
  });
}

function buildHeaderKeys(headerRow: string[]): string[] {
  const seen = new Map<string, number>();
  let blankCount = 0;

  return headerRow.map((raw) => {
    const trimmed = raw.trim();
    const base =
      trimmed === '' ? (blankCount++ === 0 ? '__EMPTY' : `__EMPTY_${blankCount - 1}`) : trimmed;

    const previous = seen.get(base);
    if (previous === undefined) {
      seen.set(base, 0);
      return base;
    }

    const next = previous + 1;
    seen.set(base, next);
    return `${base}_${next}`;
  });
}
