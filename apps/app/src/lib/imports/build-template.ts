/**
 * Shared XLSX template builder for the import surfaces.
 *
 * Each import flow registers a TemplateSpec listing column headers + a
 * couple of example rows. buildTemplateXlsx() produces a base64 XLSX
 * the client can stream as a download via Blob.
 */
import * as XLSX from 'xlsx';

export interface TemplateSpec {
  /** Sheet name shown in Excel tab strip */
  sheetName: string;
  /** Column header order (string[] — XLSX preserves it) */
  headers: string[];
  /** 1-3 example rows so users see expected formats per column */
  examples: Array<Record<string, string | number | boolean | null>>;
}

export function buildTemplateXlsx(spec: TemplateSpec): {
  fileName: string;
  fileData: string;
  mimeType: string;
} {
  // Build sheet from explicit headers + examples so column order is stable
  const sheet = XLSX.utils.aoa_to_sheet([
    spec.headers,
    ...spec.examples.map((row) => spec.headers.map((h) => row[h] ?? '')),
  ]);

  // Modest column widths so the template opens readable
  sheet['!cols'] = spec.headers.map((h) => ({
    wch: Math.max(h.length + 2, 14),
  }));

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, spec.sheetName);
  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

  return {
    fileName: `matproof-import-template-${spec.sheetName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.xlsx`,
    fileData: buffer.toString('base64'),
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  };
}

/**
 * Helper for client components: decode base64 + trigger file download.
 * Used by every "Download template" button.
 */
export function downloadBase64File(
  fileName: string,
  base64: string,
  mimeType: string,
): void {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
