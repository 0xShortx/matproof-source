/**
 * PDF rendering for a sealed Annex IV version.
 *
 * The sealed JSON is the source of truth — it is what the content hash covers
 * and what integrity verification re-computes. This PDF is a rendering of that
 * JSON for human readers: a notified body or a market surveillance authority
 * responding to an Art. 74 request expects a document, not a database row.
 *
 * The hash is printed on the cover page so a reader can tie the paper artifact
 * back to the sealed record it was rendered from. That is the whole point of
 * rendering from a sealed version rather than from the live draft: two people
 * holding the same document can confirm they are looking at the same thing.
 *
 * Pure: takes data, returns bytes. No database, no S3 — the service owns
 * persistence so this stays testable.
 */

import { jsPDF } from 'jspdf';
import { ANNEX_IV_SECTIONS, type AnnexIvSectionKey } from './version-sealer';

/** Human titles matching the Annex IV enumeration. */
const SECTION_TITLES: Record<AnnexIvSectionKey, string> = {
  generalDescription: 'General description of the AI system',
  detailedDescription:
    'Detailed description of the elements of the AI system and of the process for its development',
  monitoringControlling:
    'Detailed information about the monitoring, functioning and control of the AI system',
  performanceLimitations:
    'Appropriateness of the performance metrics for the specific AI system',
  riskManagement: 'Risk management system in accordance with Article 9',
  changesMade:
    'Description of relevant changes made by the provider to the system through its lifecycle',
  standardsApplied:
    'List of harmonised standards applied, or detailed description of the solutions adopted',
  euDeclaration: 'Copy of the EU declaration of conformity',
  postMarketMonitoring:
    'Detailed description of the system in place to evaluate the AI system performance in the post-market phase',
};

export interface SealedVersionForPdf {
  versionNumber: number;
  versionLabel?: string | null;
  reason?: string | null;
  contentHash: string;
  sealedAt: Date | string;
  sections: Record<string, unknown>;
  aiBomJson?: unknown;
}

export interface SystemForPdf {
  name: string;
  provider?: string | null;
  version?: string | null;
  riskCategory?: string | null;
  annexIiiCategory?: string | null;
}

/**
 * Render a value into readable lines. Section blobs are free-form JSON owned by
 * the service layer, so this walks them generically rather than assuming a
 * shape that would silently drop fields when the wizard schema changes.
 */
function renderValue(value: unknown, depth = 0): string[] {
  const indent = '  '.repeat(depth);

  if (value === null || value === undefined) return [`${indent}—`];
  if (typeof value === 'string') return value ? [`${indent}${value}`] : [`${indent}—`];
  if (typeof value === 'number' || typeof value === 'boolean') {
    return [`${indent}${String(value)}`];
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return [`${indent}—`];
    return value.flatMap((item) => {
      const rendered = renderValue(item, depth + 1);
      // Bullet the first line of each element so a list reads as a list.
      return rendered.map((line, i) =>
        i === 0 ? `${indent}• ${line.trimStart()}` : line,
      );
    });
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return [`${indent}—`];
    return entries.flatMap(([key, nested]) => {
      const label = humanise(key);
      const rendered = renderValue(nested, depth + 1);
      // Keep short scalars on the same line as their label for density.
      if (rendered.length === 1 && rendered[0].trim().length < 60) {
        return [`${indent}${label}: ${rendered[0].trim()}`];
      }
      return [`${indent}${label}:`, ...rendered];
    });
  }

  return [`${indent}${String(value)}`];
}

function humanise(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/^./, (c) => c.toUpperCase());
}

export function renderSealedVersionPdf(params: {
  system: SystemForPdf;
  version: SealedVersionForPdf;
}): ArrayBuffer {
  const { system, version } = params;

  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  const sealedAt =
    version.sealedAt instanceof Date
      ? version.sealedAt
      : new Date(version.sealedAt);

  // ── Cover ──
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('Technical Documentation', margin, y);
  y += 9;
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text('Annex IV, Regulation (EU) 2024/1689', margin, y);
  y += 12;

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(system.name, margin, y);
  y += 10;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(60, 60, 60);

  const meta: Array<[string, string]> = [
    ['Provider', system.provider ?? '—'],
    ['System version', system.version ?? '—'],
    ['Risk classification', system.riskCategory ?? 'not classified'],
    ['Annex III category', system.annexIiiCategory ?? '—'],
    ['Document version', String(version.versionNumber)],
    ['Sealed at', sealedAt.toISOString()],
  ];
  if (version.versionLabel) meta.push(['Label', version.versionLabel]);
  if (version.reason) meta.push(['Reason for this version', version.reason]);

  for (const [label, value] of meta) {
    ensureSpace(6);
    doc.setFont('helvetica', 'bold');
    doc.text(`${label}:`, margin, y);
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(value, contentWidth - 55) as string[];
    doc.text(lines[0] ?? '—', margin + 52, y);
    y += 6;
    for (const line of lines.slice(1)) {
      ensureSpace(5);
      doc.text(line, margin + 52, y);
      y += 5;
    }
  }

  y += 4;
  ensureSpace(18);
  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.3);
  doc.line(margin, y, margin + contentWidth, y);
  y += 6;

  doc.setFontSize(9);
  doc.setTextColor(90, 90, 90);
  doc.setFont('helvetica', 'bold');
  doc.text('Content hash (SHA-256)', margin, y);
  y += 5;
  doc.setFont('courier', 'normal');
  // Split so the full hash is legible rather than clipped at the margin.
  const hashLines = doc.splitTextToSize(version.contentHash, contentWidth) as string[];
  for (const line of hashLines) {
    ensureSpace(5);
    doc.text(line, margin, y);
    y += 5;
  }
  y += 2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const note = doc.splitTextToSize(
    'This document renders a sealed version of the technical file. The hash above covers the section content and the AI bill of materials as sealed; re-computing it over the stored record reproduces this value.',
    contentWidth,
  ) as string[];
  for (const line of note) {
    ensureSpace(4);
    doc.text(line, margin, y);
    y += 4;
  }

  // ── Sections ──
  doc.addPage();
  y = margin;

  ANNEX_IV_SECTIONS.forEach((key, index) => {
    const content = version.sections?.[key];

    ensureSpace(20);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 0, 0);
    const titleLines = doc.splitTextToSize(
      `${index + 1}. ${SECTION_TITLES[key]}`,
      contentWidth,
    ) as string[];
    for (const line of titleLines) {
      ensureSpace(6);
      doc.text(line, margin, y);
      y += 6;
    }

    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.3);
    doc.line(margin, y, margin + contentWidth, y);
    y += 5;

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');

    const isEmpty =
      content === null ||
      content === undefined ||
      (typeof content === 'object' && Object.keys(content as object).length === 0);

    if (isEmpty) {
      // Say so explicitly. A silently omitted section reads as an export
      // artefact; a stated gap is information the reader needs.
      doc.setTextColor(150, 60, 60);
      doc.text('No content recorded for this section at the time of sealing.', margin, y);
      doc.setTextColor(0, 0, 0);
      y += 9;
      return;
    }

    for (const raw of renderValue(content)) {
      const lines = doc.splitTextToSize(raw, contentWidth - 4) as string[];
      for (const line of lines) {
        ensureSpace(5);
        doc.text(line, margin + 2, y);
        y += 4.5;
      }
    }
    y += 6;
  });

  // ── Footer on every page ──
  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page);
    doc.setFontSize(8);
    doc.setTextColor(130, 130, 130);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `${system.name} — Annex IV technical documentation — version ${version.versionNumber}`,
      margin,
      pageHeight - 10,
    );
    doc.text(`${page} / ${pageCount}`, pageWidth - margin, pageHeight - 10, {
      align: 'right',
    });
  }

  return doc.output('arraybuffer');
}
