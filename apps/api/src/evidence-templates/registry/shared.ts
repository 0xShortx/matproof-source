import type ExcelJS from 'exceljs';

/**
 * Shared header styling for evidence template spreadsheets. Matches the
 * Matproof brand dark-nav palette so files feel consistent across templates.
 */
export function applyHeaderStyle(row: ExcelJS.Row): void {
  row.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  row.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0B3B2E' },
  };
  row.alignment = { vertical: 'middle' };
}
