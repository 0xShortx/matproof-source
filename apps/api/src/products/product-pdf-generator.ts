import { Injectable, Logger } from '@nestjs/common';
import { jsPDF } from 'jspdf';

interface ProductData {
  name: string;
  version: string | null;
  description: string | null;
  craClass: string;
  status: string;
  conformityStatus: string;
  ceMarkingApplied: boolean;
  supportPeriodYears: number;
  securityContactEmail: string | null;
  securityContactUrl: string | null;
  releaseDate: string | null;
  endOfSupportDate: string | null;
  organization?: { name: string } | null;
}

interface SbomData {
  format: string;
  componentCount: number;
}

interface VulnData {
  cveId: string | null;
  osvId: string | null;
  severity: string;
  status: string;
  title: string | null;
  reportedToEnisa: boolean;
  enisaStatus: string;
}

interface SecurityUpdateData {
  version: string;
  releaseDate: string;
  description: string | null;
  cveIds: string[];
  isEmergency: boolean;
}

interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  notes?: string;
  completedAt?: string;
}

@Injectable()
export class ProductPdfGenerator {
  private readonly logger = new Logger(ProductPdfGenerator.name);

  async generate(
    product: ProductData,
    sboms: SbomData[],
    vulnerabilities: VulnData[],
    securityUpdates: SecurityUpdateData[],
    checklist: ChecklistItem[],
  ): Promise<Buffer> {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20;
    const contentWidth = pageWidth - margin * 2;
    let y = 20;

    const checkPage = (needed: number) => {
      if (y + needed > 270) {
        doc.addPage();
        y = 20;
      }
    };

    // --- Cover Page ---
    y = 60;
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text('CRA COMPLIANCE REPORT', pageWidth / 2, y, { align: 'center' });

    y += 20;
    doc.setFontSize(24);
    doc.setTextColor(0, 0, 0);
    doc.text(product.name, pageWidth / 2, y, { align: 'center' });

    if (product.version) {
      y += 10;
      doc.setFontSize(14);
      doc.setTextColor(80, 80, 80);
      doc.text(`Version ${product.version}`, pageWidth / 2, y, {
        align: 'center',
      });
    }

    y += 10;
    doc.setFontSize(12);
    doc.setTextColor(100, 100, 100);
    doc.text(
      `CRA Class: ${(product.craClass || 'default').replace(/_/g, ' ')}`,
      pageWidth / 2,
      y,
      { align: 'center' },
    );

    y += 20;
    doc.setFontSize(10);
    doc.text(
      `Organization: ${product.organization?.name || 'N/A'}`,
      pageWidth / 2,
      y,
      { align: 'center' },
    );

    y += 8;
    doc.text(
      `Generated: ${new Date().toLocaleDateString('en-GB')}`,
      pageWidth / 2,
      y,
      { align: 'center' },
    );

    // --- Product Details ---
    doc.addPage();
    y = 20;
    doc.setFontSize(16);
    doc.setTextColor(0, 0, 0);
    doc.text('Product Details', margin, y);
    y += 10;

    doc.setFontSize(10);
    const details = [
      ['Name', product.name],
      ['Version', product.version || '-'],
      ['Description', product.description || '-'],
      ['CRA Class', (product.craClass || '').replace(/_/g, ' ')],
      ['Status', (product.status || '').replace(/_/g, ' ')],
      [
        'Conformity Status',
        (product.conformityStatus || '').replace(/_/g, ' '),
      ],
      ['CE Marking', product.ceMarkingApplied ? 'Applied' : 'Not Applied'],
      ['Support Period', `${product.supportPeriodYears} years`],
      ['Security Contact', product.securityContactEmail || '-'],
      ['Security URL', product.securityContactUrl || '-'],
      [
        'Release Date',
        product.releaseDate
          ? new Date(product.releaseDate).toLocaleDateString('en-GB')
          : '-',
      ],
      [
        'End of Support',
        product.endOfSupportDate
          ? new Date(product.endOfSupportDate).toLocaleDateString('en-GB')
          : '-',
      ],
    ];

    for (const [label, value] of details) {
      checkPage(8);
      doc.setTextColor(100, 100, 100);
      doc.text(`${label}:`, margin, y);
      doc.setTextColor(0, 0, 0);
      const lines = doc.splitTextToSize(String(value), contentWidth - 50);
      doc.text(lines, margin + 50, y);
      y += Math.max(7, lines.length * 5 + 2);
    }

    // --- SBOM Summary ---
    y += 10;
    checkPage(30);
    doc.setFontSize(16);
    doc.text('SBOM Summary', margin, y);
    y += 10;

    doc.setFontSize(10);
    if (sboms.length === 0) {
      doc.setTextColor(100, 100, 100);
      doc.text('No SBOMs uploaded.', margin, y);
      y += 7;
    } else {
      const latestSbom = sboms[0];
      doc.setTextColor(0, 0, 0);
      doc.text(`Total SBOMs: ${sboms.length}`, margin, y);
      y += 7;
      doc.text(
        `Latest Format: ${latestSbom.format.toUpperCase()}`,
        margin,
        y,
      );
      y += 7;
      doc.text(
        `Component Count (latest): ${latestSbom.componentCount}`,
        margin,
        y,
      );
      y += 7;
    }

    // --- Vulnerability Summary ---
    y += 10;
    checkPage(40);
    doc.setFontSize(16);
    doc.text('Vulnerability Summary', margin, y);
    y += 10;

    doc.setFontSize(10);
    if (vulnerabilities.length === 0) {
      doc.setTextColor(100, 100, 100);
      doc.text('No vulnerabilities recorded.', margin, y);
      y += 7;
    } else {
      const bySeverity: Record<string, number> = {};
      let openCount = 0;
      let resolvedCount = 0;

      for (const v of vulnerabilities) {
        bySeverity[v.severity] = (bySeverity[v.severity] || 0) + 1;
        if (v.status === 'open' || v.status === 'investigating') openCount++;
        else resolvedCount++;
      }

      doc.setTextColor(0, 0, 0);
      doc.text(`Total: ${vulnerabilities.length}`, margin, y);
      y += 7;
      doc.text(`Open: ${openCount} | Resolved: ${resolvedCount}`, margin, y);
      y += 7;

      doc.text('By severity:', margin, y);
      y += 7;
      for (const [sev, count] of Object.entries(bySeverity)) {
        checkPage(7);
        doc.text(`  ${sev}: ${count}`, margin, y);
        y += 6;
      }
    }

    // --- Security Updates ---
    y += 10;
    checkPage(30);
    doc.setFontSize(16);
    doc.text('Security Updates', margin, y);
    y += 10;

    doc.setFontSize(10);
    if (securityUpdates.length === 0) {
      doc.setTextColor(100, 100, 100);
      doc.text('No security updates released.', margin, y);
      y += 7;
    } else {
      doc.setTextColor(0, 0, 0);
      for (const upd of securityUpdates) {
        checkPage(25);
        doc.setFont('helvetica', 'bold');
        doc.text(
          `v${upd.version}${upd.isEmergency ? ' [EMERGENCY]' : ''}`,
          margin,
          y,
        );
        doc.setFont('helvetica', 'normal');
        y += 6;
        doc.setTextColor(100, 100, 100);
        doc.text(
          new Date(upd.releaseDate).toLocaleDateString('en-GB'),
          margin,
          y,
        );
        y += 6;
        if (upd.description) {
          doc.setTextColor(0, 0, 0);
          const lines = doc.splitTextToSize(upd.description, contentWidth);
          doc.text(lines, margin, y);
          y += lines.length * 5 + 2;
        }
        if (upd.cveIds && upd.cveIds.length > 0) {
          doc.setTextColor(80, 80, 80);
          doc.text(`CVEs: ${upd.cveIds.join(', ')}`, margin, y);
          y += 6;
        }
        doc.setTextColor(0, 0, 0);
        y += 4;
      }
    }

    // --- ENISA Notifications ---
    y += 10;
    checkPage(30);
    doc.setFontSize(16);
    doc.text('ENISA Notifications', margin, y);
    y += 10;

    doc.setFontSize(10);
    const reportedVulns = vulnerabilities.filter(
      (v) => v.enisaStatus !== 'not_required',
    );

    if (reportedVulns.length === 0) {
      doc.setTextColor(100, 100, 100);
      doc.text('No ENISA notifications required.', margin, y);
      y += 7;
    } else {
      doc.setTextColor(0, 0, 0);
      for (const v of reportedVulns) {
        checkPage(12);
        doc.text(
          `${v.cveId || v.osvId || v.title || 'Unknown'}: ${(v.enisaStatus || '').replace(/_/g, ' ')}`,
          margin,
          y,
        );
        y += 7;
      }
    }

    // --- Compliance Checklist ---
    doc.addPage();
    y = 20;
    doc.setFontSize(16);
    doc.setTextColor(0, 0, 0);
    doc.text('CRA Compliance Checklist', margin, y);
    y += 10;

    const completedCount = checklist.filter((c) => c.completed).length;
    doc.setFontSize(10);
    doc.text(
      `Progress: ${completedCount} / ${checklist.length} (${checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0}%)`,
      margin,
      y,
    );
    y += 10;

    for (const item of checklist) {
      checkPage(18);
      const status = item.completed ? '[X]' : '[ ]';
      doc.setFont('helvetica', 'bold');
      doc.text(`${status} ${item.title}`, margin, y);
      doc.setFont('helvetica', 'normal');
      y += 6;

      doc.setTextColor(100, 100, 100);
      const descLines = doc.splitTextToSize(item.description, contentWidth - 10);
      doc.text(descLines, margin + 5, y);
      y += descLines.length * 5 + 2;

      if (item.notes) {
        doc.setTextColor(60, 60, 160);
        const noteLines = doc.splitTextToSize(`Note: ${item.notes}`, contentWidth - 10);
        doc.text(noteLines, margin + 5, y);
        y += noteLines.length * 5 + 2;
      }

      doc.setTextColor(0, 0, 0);
      y += 3;
    }

    // Return as Buffer
    const arrayBuffer = doc.output('arraybuffer');
    return Buffer.from(arrayBuffer);
  }
}
