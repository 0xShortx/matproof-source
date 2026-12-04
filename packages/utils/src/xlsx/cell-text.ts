import type ExcelJS from 'exceljs';

/**
 * How to render boolean cells as text.
 *
 * The two readers in this package replaced two different `xlsx` call sites and
 * must keep their original output, so this is not cosmetic:
 * - `excel` → `TRUE` / `FALSE`, what `sheet_to_json(..., { raw: false })`
 *   produced. The app's importers compare these strings, so the casing is
 *   load-bearing.
 * - `js` → `true` / `false`, what `String(cell)` over a `raw: true` sheet
 *   produced. The API's content extraction feeds this to an LLM.
 */
export type XlsxBooleanStyle = 'excel' | 'js';

/**
 * Renders an ExcelJS cell value as plain text.
 *
 * ExcelJS returns structured objects where `xlsx` returned strings — formulas
 * as `{ formula, result }`, hyperlinks as `{ text, hyperlink }`, styled runs as
 * `{ richText: [...] }` — so each shape has to be flattened explicitly or the
 * cell stringifies to `[object Object]` and silently poisons whatever consumes
 * it.
 */
export function xlsxCellText(
  value: ExcelJS.CellValue,
  booleanStyle: XlsxBooleanStyle = 'js',
): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'boolean') {
    if (booleanStyle === 'excel') return value ? 'TRUE' : 'FALSE';
    return String(value);
  }
  if (typeof value === 'number') return String(value);
  if (value instanceof Date) return value.toISOString();

  if (typeof value === 'object') {
    const candidate = value as unknown as Record<string, unknown>;

    if (Array.isArray(candidate.richText)) {
      return (candidate.richText as { text?: string }[]).map((run) => run.text ?? '').join('');
    }
    // Formula cells: prefer the cached result, which is what a reader sees.
    if ('result' in candidate) {
      return xlsxCellText(candidate.result as ExcelJS.CellValue, booleanStyle);
    }
    if (typeof candidate.text === 'string') return candidate.text;
    if ('error' in candidate) return String(candidate.error);
    // A shared formula with no cached result has nothing readable to show —
    // and neither does any other object shape ExcelJS might add later, so fall
    // back to empty rather than stringifying it to '[object Object]'.
    return '';
  }

  return String(value);
}

/**
 * Reads one ExcelJS row as a dense array of cell text.
 *
 * `row.values` is 1-based and sparse — index 0 is always empty — so blank cells
 * become '' and column positions stay aligned with the header row.
 */
export function xlsxRowCells(row: ExcelJS.Row, booleanStyle: XlsxBooleanStyle = 'js'): string[] {
  const values = row.values as ExcelJS.CellValue[];
  const cells: string[] = [];
  for (let col = 1; col < values.length; col++) {
    cells.push(xlsxCellText(values[col], booleanStyle));
  }
  return cells;
}
