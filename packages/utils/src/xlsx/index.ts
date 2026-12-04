/**
 * Hardened xlsx reading, shared by `apps/api` and `apps/app`.
 *
 * Every path that parses an uploaded spreadsheet must go through here. The
 * `xlsx` package is pinned at 0.18.5 — the last version ever published to npm —
 * and carries two unpatched high-severity advisories that both require
 * attacker-controlled input (GHSA-4r6h-8v6p-xvw6 prototype pollution,
 * GHSA-5pgg-2g8v-p4x9 ReDoS). A customer upload is exactly that. `xlsx` remains
 * in use only for generating exports, where we control the input.
 */
export { xlsxCellText, xlsxRowCells, type XlsxBooleanStyle } from './cell-text';
export {
  assertXlsxDecompressionWithinLimit,
  loadXlsxWorkbook,
  MAX_XLSX_UNCOMPRESSED_BYTES,
} from './load-xlsx';
export { readXlsxFirstSheetRecords, readXlsxSheetRows, type XlsxSheetRows } from './rows';
export { stripXlsxDataValidations } from './sanitize-xlsx';
