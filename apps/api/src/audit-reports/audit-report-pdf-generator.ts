/**
 * Audit Report PDF Generator
 * Generates professional PDF documents for audit reports
 * Supports English (en) and German (de) localization
 */

import { jsPDF } from 'jspdf';
import { format } from 'date-fns';
import { de as dateFnsDe } from 'date-fns/locale';
import { getPdfTranslations, type PdfLocale } from './pdf-translations';

interface PDFConfig {
  doc: jsPDF;
  pageWidth: number;
  pageHeight: number;
  margin: number;
  contentWidth: number;
  lineHeight: number;
  defaultFontSize: number;
  yPosition: number;
}

function cleanTextForPDF(text: string): string {
  if (!text) return '';

  const stripped = text
    .replace(/\u00AD/g, '')
    .replace(/[\u200B-\u200F]/g, '')
    .replace(/[\u202A-\u202E]/g, '')
    .replace(/[\u2060-\u206F]/g, '')
    .replace(/\uFEFF/g, '')
    .replace(/\uFFFD/g, '');

  const replacements: Record<string, string> = {
    '\u2018': "'",
    '\u2019': "'",
    '\u201C': '"',
    '\u201D': '"',
    '\u2013': '-',
    '\u2014': '-',
    '\u2026': '...',
    '\u00A0': ' ',
    '\u2022': '*',
  };

  let cleaned = stripped;
  for (const [unicode, replacement] of Object.entries(replacements)) {
    cleaned = cleaned.replace(new RegExp(unicode, 'g'), replacement);
  }

  return cleaned;
}

function checkPageBreak(
  config: PDFConfig,
  requiredHeight: number = config.lineHeight,
): void {
  if (config.yPosition + requiredHeight > config.pageHeight - config.margin) {
    config.doc.addPage();
    config.yPosition = config.margin;
  }
}

function addText(
  config: PDFConfig,
  text: string,
  options: {
    fontSize?: number;
    bold?: boolean;
    color?: [number, number, number];
    indent?: number;
  } = {},
): void {
  const {
    fontSize = config.defaultFontSize,
    bold = false,
    color = [0, 0, 0],
    indent = 0,
  } = options;

  const cleanText = cleanTextForPDF(text);
  config.doc.setFontSize(fontSize);
  config.doc.setTextColor(color[0], color[1], color[2]);
  config.doc.setFont('helvetica', bold ? 'bold' : 'normal');

  const lines: string[] = config.doc.splitTextToSize(
    cleanText,
    config.contentWidth - indent,
  ) as string[];

  for (const line of lines) {
    checkPageBreak(config);
    config.doc.text(line, config.margin + indent, config.yPosition);
    config.yPosition += config.lineHeight;
  }
}

function addSectionHeader(config: PDFConfig, title: string): void {
  config.yPosition += config.lineHeight;
  checkPageBreak(config, config.lineHeight * 2);
  addText(config, title, { fontSize: 14, bold: true });
  config.yPosition += config.lineHeight * 0.3;

  // Underline
  config.doc.setDrawColor(60, 60, 60);
  config.doc.setLineWidth(0.5);
  config.doc.line(
    config.margin,
    config.yPosition,
    config.margin + config.contentWidth,
    config.yPosition,
  );
  config.yPosition += config.lineHeight;
}

function addSeparator(config: PDFConfig): void {
  checkPageBreak(config);
  config.doc.setDrawColor(200, 200, 200);
  config.doc.setLineWidth(0.3);
  config.doc.line(
    config.margin,
    config.yPosition,
    config.margin + config.contentWidth,
    config.yPosition,
  );
  config.yPosition += config.lineHeight;
}

function addPageNumbers(config: PDFConfig, locale: PdfLocale): void {
  const t = getPdfTranslations(locale);
  const totalPages = config.doc.internal.pages.length - 1;
  for (let i = 1; i <= totalPages; i++) {
    config.doc.setPage(i);
    config.doc.setFontSize(8);
    config.doc.setFont('helvetica', 'normal');
    config.doc.setTextColor(128, 128, 128);
    config.doc.text(
      t.pageOf(i, totalPages),
      config.pageWidth - config.margin - 30,
      config.pageHeight - 10,
    );
  }
}

function formatDate(date: Date | string, locale: PdfLocale): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return format(d, 'PP', locale === 'de' ? { locale: dateFnsDe } : undefined);
}

function formatDateTime(date: Date | string, locale: PdfLocale): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return format(d, 'PPpp', locale === 'de' ? { locale: dateFnsDe } : undefined);
}

interface DoraIncidentSummary {
  total: number;
  bySeverity: Record<string, number>;
  byStatus: Record<string, number>;
  bafinReportsRequired: number;
  bafinReportsMissed: number;
  averageResolutionHours: number | null;
}

interface DoraVendorSummary {
  total: number;
  critical: number;
  important: number;
  standard: number;
  withExitStrategy: number;
}

interface DoraRiskSummary {
  total: number;
  byStatus: Record<string, number>;
  highRisks: number;
  mediumRisks: number;
  lowRisks: number;
}

interface AuditReportData {
  title: string;
  type: string;
  status: string;
  version?: number | null;
  executiveSummary?: string | null;
  scope?: string | null;
  methodology?: string | null;
  systemDescription?: string | null;
  controlEnvironment?: string | null;
  findingsSummary?: string | null;
  recommendations?: string | null;
  conclusion?: string | null;
  appendices?: any;
  auditPeriodStart?: Date | string | null;
  auditPeriodEnd?: Date | string | null;
  reportDate?: Date | string | null;
  preparedBy?: { user?: { name?: string | null; email?: string | null } } | null;
  approvedBy?: { user?: { name?: string | null; email?: string | null } } | null;
  auditPlan?: { name?: string | null } | null;
  organization?: { name?: string | null; leiCode?: string | null } | null;
  reportFindings?: Array<{
    includeInReport: boolean;
    reportNote?: string | null;
    order?: number | null;
    finding?: {
      title?: string | null;
      description?: string | null;
      status?: string | null;
      severity?: string | null;
    } | null;
  }>;
  // DORA-specific data (populated when type === 'dora')
  doraIncidents?: DoraIncidentSummary | null;
  doraVendors?: DoraVendorSummary | null;
  doraRisks?: DoraRiskSummary | null;
}

const REPORT_TYPE_LABELS: Record<string, string> = {
  soc2_type1: 'SOC 2 Type I',
  soc2_type2: 'SOC 2 Type II',
  iso27001: 'ISO 27001',
  dora: 'DORA',
  custom: 'Custom',
};

const SEVERITY_LABELS: Record<string, Record<string, string>> = {
  en: { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low', informational: 'Informational' },
  de: { critical: 'Kritisch', high: 'Hoch', medium: 'Mittel', low: 'Niedrig', informational: 'Informativ' },
};

const COVER_LABELS: Record<string, Record<string, string>> = {
  en: {
    auditPeriod: 'Audit Period',
    reportDate: 'Report Date',
    version: 'Version',
    preparedBy: 'Prepared by',
    approvedBy: 'Approved by',
    auditPlan: 'Audit Plan',
    betaLine1: 'BETA - This report was generated by MatProof Audit Report Generator (Beta).',
    betaLine2: 'Content should be reviewed and verified before distribution.',
    disclaimerLine1: 'IMPORTANT NOTICE',
    disclaimerLine2: 'This is an internal management document generated by Matproof software. It does not constitute',
    disclaimerLine3: 'an independent audit, certification, or attestation. An independent auditor must verify compliance.',
  },
  de: {
    auditPeriod: 'Prüfungszeitraum',
    reportDate: 'Berichtsdatum',
    version: 'Version',
    preparedBy: 'Erstellt von',
    approvedBy: 'Genehmigt von',
    auditPlan: 'Audit-Plan',
    betaLine1: 'BETA - Dieser Bericht wurde vom MatProof Audit Report Generator (Beta) erstellt.',
    betaLine2: 'Der Inhalt sollte vor der Verteilung überprüft und verifiziert werden.',
    disclaimerLine1: 'WICHTIGER HINWEIS',
    disclaimerLine2: 'Dies ist ein internes Management-Dokument, erstellt von der Matproof-Software. Es stellt keine',
    disclaimerLine3: 'unabhängige Prüfung, Zertifizierung oder Bescheinigung dar. Ein unabhängiger Prüfer muss die Einhaltung verifizieren.',
  },
};

export function generateAuditReportPDF(report: AuditReportData, locale: PdfLocale = 'en'): Buffer {
  const t = getPdfTranslations(locale);
  const sev = SEVERITY_LABELS[locale] || SEVERITY_LABELS.en;
  const cover = COVER_LABELS[locale] || COVER_LABELS.en;

  const doc = new jsPDF();
  const config: PDFConfig = {
    doc,
    pageWidth: doc.internal.pageSize.getWidth(),
    pageHeight: doc.internal.pageSize.getHeight(),
    margin: 25,
    contentWidth: doc.internal.pageSize.getWidth() - 50,
    lineHeight: 6,
    defaultFontSize: 10,
    yPosition: 25,
  };

  // ── Cover Page ──

  config.yPosition = 60;

  if (report.organization?.name) {
    addText(config, report.organization.name, { fontSize: 12, color: [100, 100, 100] });
    config.yPosition += config.lineHeight;
  }

  addText(config, report.title, { fontSize: 22, bold: true });
  config.yPosition += config.lineHeight;

  const typeLabel = REPORT_TYPE_LABELS[report.type] || report.type;
  addText(config, typeLabel, { fontSize: 14, color: [80, 80, 80] });
  config.yPosition += config.lineHeight * 2;

  if (report.auditPeriodStart && report.auditPeriodEnd) {
    addText(
      config,
      `${cover.auditPeriod}: ${formatDate(report.auditPeriodStart, locale)} - ${formatDate(report.auditPeriodEnd, locale)}`,
      { fontSize: 10, color: [80, 80, 80] },
    );
  }

  if (report.reportDate) {
    addText(config, `${cover.reportDate}: ${formatDate(report.reportDate, locale)}`, {
      fontSize: 10,
      color: [80, 80, 80],
    });
  }

  if (report.version) {
    addText(config, `${cover.version}: ${report.version}`, { fontSize: 10, color: [80, 80, 80] });
  }

  config.yPosition += config.lineHeight * 2;

  if (report.preparedBy?.user) {
    addText(config, `${cover.preparedBy}: ${report.preparedBy.user.name || report.preparedBy.user.email}`, {
      fontSize: 10,
    });
  }

  if (report.approvedBy?.user) {
    addText(config, `${cover.approvedBy}: ${report.approvedBy.user.name || report.approvedBy.user.email}`, {
      fontSize: 10,
    });
  }

  if (report.auditPlan?.name) {
    addText(config, `${cover.auditPlan}: ${report.auditPlan.name}`, { fontSize: 10, color: [80, 80, 80] });
  }

  config.yPosition += config.lineHeight * 2;
  addText(config, `Status: ${report.status.replace(/_/g, ' ').toUpperCase()}`, {
    fontSize: 10,
    bold: true,
    color: [100, 100, 100],
  });

  config.yPosition += config.lineHeight * 3;
  addSeparator(config);
  config.yPosition += config.lineHeight;

  // Prominent disclaimer - this is a management document, not an independent audit
  addText(config, cover.disclaimerLine1, { fontSize: 10, bold: true, color: [180, 40, 40] });
  addText(config, cover.disclaimerLine2, { fontSize: 9, color: [120, 40, 40] });
  addText(config, cover.disclaimerLine3, { fontSize: 9, color: [120, 40, 40] });
  config.yPosition += config.lineHeight;
  addText(config, cover.betaLine1, { fontSize: 8, color: [150, 150, 150] });
  addText(config, cover.betaLine2, { fontSize: 8, color: [150, 150, 150] });

  // ── Table of Contents ──

  doc.addPage();
  config.yPosition = config.margin;

  addText(config, t.tableOfContents, { fontSize: 16, bold: true });
  config.yPosition += config.lineHeight;

  const tocItems = [
    { label: t.executiveSummary, key: 'executiveSummary' },
    { label: t.scope, key: 'scope' },
    { label: t.methodology, key: 'methodology' },
    { label: t.systemDescription, key: 'systemDescription' },
    { label: t.controlEnvironment, key: 'controlEnvironment' },
    { label: t.findingsSummary, key: 'findingsSummary' },
    { label: t.detailedFindings, key: '_findings' },
    { label: t.recommendations, key: 'recommendations' },
    { label: t.conclusion, key: 'conclusion' },
  ];

  const isDora = report.type === 'dora';
  if (isDora) {
    tocItems.push(
      { label: t.ictRiskManagement, key: '_doraRisks' },
      { label: t.ictIncidentSummary, key: '_doraIncidents' },
      { label: t.digitalResilienceTesting, key: '_doraResilience' },
      { label: t.ictThirdPartyRisk, key: '_doraVendors' },
      { label: t.bafinComplianceStatus, key: '_doraBafin' },
    );
  }

  for (const item of tocItems) {
    let hasContent: boolean;
    if (item.key === '_findings') {
      hasContent = (report.reportFindings?.filter((f) => f.includeInReport)?.length ?? 0) > 0;
    } else if (item.key === '_doraRisks') {
      hasContent = !!report.doraRisks;
    } else if (item.key === '_doraIncidents') {
      hasContent = !!report.doraIncidents;
    } else if (item.key === '_doraResilience') {
      hasContent = isDora;
    } else if (item.key === '_doraVendors') {
      hasContent = !!report.doraVendors;
    } else if (item.key === '_doraBafin') {
      hasContent = !!report.doraIncidents;
    } else {
      hasContent = !!report[item.key as keyof AuditReportData];
    }

    addText(config, item.label, { fontSize: 11, color: hasContent ? [0, 0, 0] : [180, 180, 180] });
  }

  // ── Sections ──

  const sections = [
    { title: t.executiveSummary, content: report.executiveSummary },
    { title: t.scope, content: report.scope },
    { title: t.methodology, content: report.methodology },
    { title: t.systemDescription, content: report.systemDescription },
    { title: t.controlEnvironment, content: report.controlEnvironment },
    { title: t.findingsSummary, content: report.findingsSummary },
  ];

  for (const section of sections) {
    if (!section.content) continue;

    doc.addPage();
    config.yPosition = config.margin;
    addSectionHeader(config, section.title);

    const paragraphs = section.content.split('\n');
    for (const paragraph of paragraphs) {
      if (paragraph.trim()) {
        addText(config, paragraph.trim());
        config.yPosition += config.lineHeight * 0.3;
      }
    }
  }

  // ── Detailed Findings ──

  const includedFindings = (report.reportFindings || [])
    .filter((f) => f.includeInReport)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  if (includedFindings.length > 0) {
    doc.addPage();
    config.yPosition = config.margin;
    addSectionHeader(config, t.detailedFindings);

    for (let i = 0; i < includedFindings.length; i++) {
      const rf = includedFindings[i];
      const finding = rf.finding;
      if (!finding) continue;

      checkPageBreak(config, config.lineHeight * 6);

      addText(config, `${t.finding} ${i + 1}: ${finding.title || 'Untitled'}`, {
        fontSize: 11,
        bold: true,
      });

      if (finding.severity) {
        const severityLabel = sev[finding.severity] || finding.severity;
        const severityColor = getSeverityColor(finding.severity);
        addText(config, `${t.severity}: ${severityLabel}`, {
          fontSize: 9,
          color: severityColor,
          indent: 5,
        });
      }

      if (finding.status) {
        addText(config, `${t.status}: ${finding.status}`, {
          fontSize: 9,
          color: [100, 100, 100],
          indent: 5,
        });
      }

      if (finding.description) {
        config.yPosition += config.lineHeight * 0.3;
        addText(config, finding.description, { indent: 5 });
      }

      if (rf.reportNote) {
        config.yPosition += config.lineHeight * 0.3;
        addText(config, t.auditorNote, { fontSize: 9, bold: true, indent: 5 });
        addText(config, rf.reportNote, { fontSize: 9, color: [60, 60, 60], indent: 10 });
      }

      config.yPosition += config.lineHeight;
      addSeparator(config);
    }
  }

  // ── Recommendations ──

  if (report.recommendations) {
    doc.addPage();
    config.yPosition = config.margin;
    addSectionHeader(config, t.recommendations);

    const paragraphs = report.recommendations.split('\n');
    for (const paragraph of paragraphs) {
      if (paragraph.trim()) {
        addText(config, paragraph.trim());
        config.yPosition += config.lineHeight * 0.3;
      }
    }
  }

  // ── Conclusion ──

  if (report.conclusion) {
    doc.addPage();
    config.yPosition = config.margin;
    addSectionHeader(config, t.conclusion);

    const paragraphs = report.conclusion.split('\n');
    for (const paragraph of paragraphs) {
      if (paragraph.trim()) {
        addText(config, paragraph.trim());
        config.yPosition += config.lineHeight * 0.3;
      }
    }
  }

  // ── DORA-Specific Sections ──

  if (isDora) {
    // Section 10: ICT Risk Management Framework
    if (report.doraRisks) {
      doc.addPage();
      config.yPosition = config.margin;
      addSectionHeader(config, t.ictRiskManagement);

      const r = report.doraRisks;
      addText(config, t.orgMaintainsRiskRegister(r.total));
      config.yPosition += config.lineHeight * 0.5;

      addText(config, t.riskDistribution, { bold: true });
      addText(config, `  ${t.high}: ${r.highRisks}`, { indent: 5 });
      addText(config, `  ${t.medium}: ${r.mediumRisks}`, { indent: 5 });
      addText(config, `  ${t.low}: ${r.lowRisks}`, { indent: 5 });
      config.yPosition += config.lineHeight * 0.5;

      addText(config, t.riskStatusBreakdown, { bold: true });
      for (const [status, count] of Object.entries(r.byStatus)) {
        addText(config, `  ${status.replace(/_/g, ' ')}: ${count}`, { indent: 5 });
      }

      config.yPosition += config.lineHeight;
      addText(config, t.doraArt6to9, { color: [80, 80, 80] });
    }

    // Section 11: ICT Incident Management Summary
    if (report.doraIncidents) {
      doc.addPage();
      config.yPosition = config.margin;
      addSectionHeader(config, t.ictIncidentSummary);

      const inc = report.doraIncidents;
      addText(config, t.incidentsRecorded(inc.total));
      config.yPosition += config.lineHeight * 0.5;

      addText(config, t.incidentsBySeverity, { bold: true });
      for (const [severity, count] of Object.entries(inc.bySeverity)) {
        addText(config, `  ${severity}: ${count}`, { indent: 5 });
      }
      config.yPosition += config.lineHeight * 0.5;

      addText(config, t.incidentsByStatus, { bold: true });
      for (const [status, count] of Object.entries(inc.byStatus)) {
        addText(config, `  ${status.replace(/_/g, ' ')}: ${count}`, { indent: 5 });
      }
      config.yPosition += config.lineHeight * 0.5;

      if (inc.averageResolutionHours != null) {
        addText(config, `${t.averageResolutionTime} ${inc.averageResolutionHours.toFixed(1)} ${t.hours}`, {
          bold: true,
        });
      }

      config.yPosition += config.lineHeight * 0.5;
      addText(config, `${t.bafinReportsRequired} ${inc.bafinReportsRequired}`, { bold: true });
      if (inc.bafinReportsMissed > 0) {
        addText(config, `${t.bafinDeadlinesMissed} ${inc.bafinReportsMissed}`, {
          bold: true,
          color: [180, 0, 0],
        });
      }

      config.yPosition += config.lineHeight;
      addText(config, t.doraArt17to23, { color: [80, 80, 80] });
    }

    // Section 12: Digital Operational Resilience Testing
    doc.addPage();
    config.yPosition = config.margin;
    addSectionHeader(config, t.digitalResilienceTesting);

    addText(config, t.doraArt24to27);
    config.yPosition += config.lineHeight * 0.5;

    for (const item of t.testingItems) {
      addText(config, `* ${item}`, { indent: 5 });
    }

    config.yPosition += config.lineHeight;
    addText(config, t.resilienceTestingNote, { color: [80, 80, 80] });

    // Section 13: ICT Third-Party Risk Assessment
    if (report.doraVendors) {
      doc.addPage();
      config.yPosition = config.margin;
      addSectionHeader(config, t.ictThirdPartyRisk);

      const v = report.doraVendors;
      addText(config, t.orgManagesProviders(v.total));
      config.yPosition += config.lineHeight * 0.5;

      addText(config, t.providerClassification, { bold: true });
      addText(config, `  ${t.critical}: ${v.critical}`, { indent: 5 });
      addText(config, `  ${t.important}: ${v.important}`, { indent: 5 });
      addText(config, `  ${t.standard}: ${v.standard}`, { indent: 5 });
      config.yPosition += config.lineHeight * 0.5;

      const exitPct = v.total > 0 ? Math.round((v.withExitStrategy / v.total) * 100) : 0;
      addText(config, `${t.exitStrategiesDocumented} ${v.withExitStrategy} ${t.of} ${v.total} (${exitPct}%)`, {
        bold: true,
      });

      config.yPosition += config.lineHeight;
      addText(config, t.doraArt28to30, { color: [80, 80, 80] });
    }

    // Section 14: BaFin Compliance Status
    if (report.doraIncidents) {
      doc.addPage();
      config.yPosition = config.margin;
      addSectionHeader(config, t.bafinComplianceStatus);

      const inc = report.doraIncidents;

      addText(config, t.bafinComplianceIntro);
      config.yPosition += config.lineHeight * 0.5;

      addText(config, t.reportingRequirements, { bold: true });
      addText(config, `  ${t.totalIncidentsRequiringBafin} ${inc.bafinReportsRequired}`, { indent: 5 });
      addText(config, `  ${t.reportingDeadlinesMissed} ${inc.bafinReportsMissed}`, {
        indent: 5,
        color: inc.bafinReportsMissed > 0 ? [180, 0, 0] : [0, 0, 0],
      });
      config.yPosition += config.lineHeight * 0.5;

      addText(config, t.bafinReportingDeadlines, { bold: true });
      addText(config, `  ${t.initialReport4h}`, { indent: 5 });
      addText(config, `  ${t.intermediateReport72h}`, { indent: 5 });
      addText(config, `  ${t.finalReport1m}`, { indent: 5 });

      config.yPosition += config.lineHeight;
      const complianceStatus =
        inc.bafinReportsMissed === 0 ? t.allDeadlinesMet : t.deadlinesMissedMsg(inc.bafinReportsMissed);
      addText(config, complianceStatus, {
        bold: true,
        color: inc.bafinReportsMissed === 0 ? [0, 120, 0] : [180, 0, 0],
      });
    }
  }

  // ── Appendices ──

  if (report.appendices && typeof report.appendices === 'object') {
    const appendixEntries = Array.isArray(report.appendices)
      ? report.appendices
      : Object.entries(report.appendices);

    if (appendixEntries.length > 0) {
      doc.addPage();
      config.yPosition = config.margin;
      addSectionHeader(config, t.appendices);

      for (const entry of appendixEntries) {
        checkPageBreak(config, config.lineHeight * 3);

        if (Array.isArray(entry) && entry.length === 2) {
          addText(config, String(entry[0]), { fontSize: 11, bold: true });
          addText(config, String(entry[1]), { fontSize: 9, color: [60, 60, 60], indent: 5 });
        } else if (typeof entry === 'object' && entry !== null) {
          const obj = entry as Record<string, unknown>;
          if (obj.title) {
            addText(config, String(obj.title), { fontSize: 11, bold: true });
          }
          if (obj.content) {
            addText(config, String(obj.content), { fontSize: 9, color: [60, 60, 60], indent: 5 });
          }
        }
        config.yPosition += config.lineHeight;
      }
    }
  }

  // ── Footer with generation timestamp ──

  const lastPage = config.doc.internal.pages.length - 1;
  config.doc.setPage(lastPage);
  config.yPosition = config.pageHeight - config.margin - config.lineHeight;
  addText(config, `${t.generated}: ${formatDateTime(new Date(), locale)}`, {
    fontSize: 8,
    color: [160, 160, 160],
  });

  addPageNumbers(config, locale);

  return Buffer.from(doc.output('arraybuffer'));
}

interface BaFinReportData {
  reportType: 'initial' | 'intermediate' | 'final';
  referenceNumber?: string | null;
  entity: {
    name: string;
    leiCode?: string | null;
  };
  incident: {
    title: string;
    description?: string | null;
    detectedAt?: string | null;
    classifiedAt?: string | null;
    severity: string;
    category: string;
    affectedServices?: string | null;
    clientsAffected?: number | null;
    geographicSpread?: string | null;
    dataLossOccurred: boolean;
    economicImpact?: string | null;
  };
  actions: {
    containment?: string | null;
    resolution?: string | null;
    rootCause?: string | null;
    lessonsLearned?: string | null;
  };
  timeline: {
    detectedAt?: string | null;
    classifiedAt?: string | null;
    containedAt?: string | null;
    resolvedAt?: string | null;
  };
}

/**
 * Generate BaFin incident report PDF.
 * Defaults to German since BaFin is the German financial regulator.
 */
export function generateBaFinReportPDF(data: BaFinReportData, locale: PdfLocale = 'de'): Buffer {
  const t = getPdfTranslations(locale);

  const doc = new jsPDF();
  const config: PDFConfig = {
    doc,
    pageWidth: doc.internal.pageSize.getWidth(),
    pageHeight: doc.internal.pageSize.getHeight(),
    margin: 25,
    contentWidth: doc.internal.pageSize.getWidth() - 50,
    lineHeight: 6,
    defaultFontSize: 10,
    yPosition: 25,
  };

  // Cover page
  config.yPosition = 50;
  addText(config, t.bafinIctIncidentReport, { fontSize: 20, bold: true });
  config.yPosition += config.lineHeight;

  const typeLabels: Record<string, string> = {
    initial: t.bafinInitialNotification,
    intermediate: t.bafinIntermediateReport,
    final: t.bafinFinalReport,
  };
  addText(config, typeLabels[data.reportType] || data.reportType, {
    fontSize: 14,
    color: [80, 80, 80],
  });
  config.yPosition += config.lineHeight * 2;

  if (data.referenceNumber) {
    addText(config, `${t.reference}: ${data.referenceNumber}`, { fontSize: 11 });
  }
  addText(config, `${t.entity}: ${data.entity.name}`, { fontSize: 11 });
  if (data.entity.leiCode) {
    addText(config, `${t.lei}: ${data.entity.leiCode}`, { fontSize: 11 });
  }
  addText(config, `${t.generated}: ${formatDateTime(new Date(), locale)}`, {
    fontSize: 10,
    color: [100, 100, 100],
  });

  // Incident Details
  doc.addPage();
  config.yPosition = config.margin;
  addSectionHeader(config, t.incidentClassification);

  addText(config, `${t.title}: ${data.incident.title}`, { bold: true });
  addText(config, `${t.severity}: ${data.incident.severity}`, { indent: 5 });
  addText(config, `${t.category}: ${data.incident.category.replace(/_/g, ' ')}`, { indent: 5 });
  if (data.incident.description) {
    config.yPosition += config.lineHeight * 0.5;
    addText(config, data.incident.description);
  }

  // Impact Assessment
  config.yPosition += config.lineHeight;
  addSectionHeader(config, t.impactAssessment);

  if (data.incident.affectedServices) {
    addText(config, `${t.affectedServices}: ${data.incident.affectedServices}`);
  }
  if (data.incident.clientsAffected != null) {
    addText(config, `${t.clientsAffected}: ${data.incident.clientsAffected.toLocaleString(locale)}`);
  }
  if (data.incident.geographicSpread) {
    addText(config, `${t.geographicSpread}: ${data.incident.geographicSpread}`);
  }
  addText(config, `${t.dataLossOccurred}: ${data.incident.dataLossOccurred ? t.yes : t.no}`);
  if (data.incident.economicImpact) {
    addText(config, `${t.economicImpact}: EUR ${Number(data.incident.economicImpact).toLocaleString(locale)}`);
  }

  // Timeline
  config.yPosition += config.lineHeight;
  addSectionHeader(config, t.incidentTimeline);

  const timelineEntries = [
    { label: t.detected, value: data.timeline.detectedAt },
    { label: t.classified, value: data.timeline.classifiedAt },
    { label: t.contained, value: data.timeline.containedAt },
    { label: t.resolved, value: data.timeline.resolvedAt },
  ];
  for (const entry of timelineEntries) {
    addText(config, `${entry.label}: ${entry.value ? formatDateTime(entry.value, locale) : t.pending}`);
  }

  // Actions Taken
  config.yPosition += config.lineHeight;
  addSectionHeader(config, t.actionsTaken);

  if (data.actions.containment) {
    addText(config, t.containmentActions, { bold: true });
    addText(config, data.actions.containment, { indent: 5 });
    config.yPosition += config.lineHeight * 0.5;
  }
  if (data.actions.resolution) {
    addText(config, t.resolution, { bold: true });
    addText(config, data.actions.resolution, { indent: 5 });
    config.yPosition += config.lineHeight * 0.5;
  }
  if (data.actions.rootCause) {
    addText(config, t.rootCause, { bold: true });
    addText(config, data.actions.rootCause, { indent: 5 });
    config.yPosition += config.lineHeight * 0.5;
  }

  // Lessons Learned (final report only)
  if (data.reportType === 'final' && data.actions.lessonsLearned) {
    config.yPosition += config.lineHeight;
    addSectionHeader(config, t.lessonsLearned);
    addText(config, data.actions.lessonsLearned);
  }

  addPageNumbers(config, locale);
  return Buffer.from(doc.output('arraybuffer'));
}

function getSeverityColor(severity: string): [number, number, number] {
  switch (severity) {
    case 'critical':
      return [180, 0, 0];
    case 'high':
      return [200, 100, 0];
    case 'medium':
      return [180, 150, 0];
    case 'low':
      return [0, 100, 180];
    case 'informational':
      return [100, 100, 100];
    default:
      return [100, 100, 100];
  }
}
