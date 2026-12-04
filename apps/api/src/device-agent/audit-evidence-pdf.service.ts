import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PDFDocument, PDFFont, rgb, StandardFonts } from 'pdf-lib';
import { db } from '@db';

interface PerRequirement {
  requirementName: string;
  identifier: string | null;
  passing: number;
  failing: number;
  devices: Array<{
    deviceName: string;
    hostname: string;
    memberEmail: string | null;
    checkType: string;
    passed: boolean;
    lastCheckIn: Date;
  }>;
}

interface VulnerableAppRow {
  appName: string;
  version: string;
  topCves: Array<{ cveId: string; cvssScore: number }>;
  totalCves: number;
}

interface PerDeviceVulnerability {
  deviceName: string;
  hostname: string;
  vulnerableAppsCount: number;
  vulnerableApps: VulnerableAppRow[];
}

interface AuditEvidenceData {
  organizationName: string;
  frameworkName: string;
  frameworkVersion: string;
  totalDevices: number;
  totalEvidenceRows: number;
  passingRows: number;
  failingRows: number;
  perRequirement: PerRequirement[];
  vulnerabilitySummary: {
    totalDevicesScanned: number;
    devicesWithCriticalCves: number;
    perDevice: PerDeviceVulnerability[];
  };
}

interface CachedVuln {
  cveId: string;
  cvssScore: number;
}

const CRITICAL_CVSS_THRESHOLD = 7.0;

@Injectable()
export class AuditEvidencePdfService {
  private readonly logger = new Logger(AuditEvidencePdfService.name);

  async generateAuditEvidencePdf({
    organizationId,
    frameworkInstanceId,
  }: {
    organizationId: string;
    frameworkInstanceId: string;
  }): Promise<{ pdf: Buffer; filename: string }> {
    const data = await this.buildData({ organizationId, frameworkInstanceId });
    const pdf = await this.renderPdf(data);
    const datePart = new Date().toISOString().slice(0, 10);
    const slug = data.frameworkName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return {
      pdf,
      filename: `endpoint-evidence-${slug}-${datePart}.pdf`,
    };
  }

  private async buildData({
    organizationId,
    frameworkInstanceId,
  }: {
    organizationId: string;
    frameworkInstanceId: string;
  }): Promise<AuditEvidenceData> {
    const frameworkInstance = await db.frameworkInstance.findFirst({
      where: { id: frameworkInstanceId, organizationId, deletedAt: null },
      include: {
        organization: { select: { name: true } },
        framework: { select: { id: true, name: true, version: true } },
      },
    });

    if (!frameworkInstance) {
      throw new NotFoundException('Framework instance not found');
    }

    const evidence = await db.deviceControlEvidence.findMany({
      where: {
        device: { organizationId },
        requirement: { frameworkId: frameworkInstance.framework.id },
      },
      include: {
        device: {
          select: {
            id: true,
            name: true,
            hostname: true,
            member: {
              select: { user: { select: { email: true, name: true } } },
            },
          },
        },
        requirement: {
          select: { id: true, name: true, identifier: true },
        },
      },
      orderBy: [
        { requirement: { name: 'asc' } },
        { passed: 'asc' },
        { lastCheckIn: 'desc' },
      ],
    });

    const byRequirement = new Map<string, PerRequirement>();
    const uniqueDevices = new Set<string>();

    for (const e of evidence) {
      uniqueDevices.add(e.device.id);
      let bucket = byRequirement.get(e.requirementId);
      if (!bucket) {
        bucket = {
          requirementName: e.requirement.name,
          identifier: e.requirement.identifier,
          passing: 0,
          failing: 0,
          devices: [],
        };
        byRequirement.set(e.requirementId, bucket);
      }
      if (e.passed) bucket.passing += 1;
      else bucket.failing += 1;
      bucket.devices.push({
        deviceName: e.device.name,
        hostname: e.device.hostname,
        memberEmail: e.device.member?.user?.email ?? null,
        checkType: e.checkType,
        passed: e.passed,
        lastCheckIn: e.lastCheckIn,
      });
    }

    const passingRows = evidence.filter((e) => e.passed).length;

    const vulnerabilitySummary = await this.buildVulnerabilitySummary(
      organizationId,
    );

    return {
      organizationName: frameworkInstance.organization.name,
      frameworkName: frameworkInstance.framework.name,
      frameworkVersion: frameworkInstance.framework.version,
      totalDevices: uniqueDevices.size,
      totalEvidenceRows: evidence.length,
      passingRows,
      failingRows: evidence.length - passingRows,
      perRequirement: Array.from(byRequirement.values()),
      vulnerabilitySummary,
    };
  }

  /**
   * Joins DeviceInstalledApp ↔ CveCacheEntry to produce per-device
   * vulnerable-software rows for the framework PDF. Includes every device
   * that has had its inventory collected, even if it's clean — auditors
   * value the negative evidence too.
   */
  private async buildVulnerabilitySummary(
    organizationId: string,
  ): Promise<AuditEvidenceData['vulnerabilitySummary']> {
    const devices = await db.device.findMany({
      where: {
        organizationId,
        vulnerableAppsCount: { not: null },
      },
      select: {
        id: true,
        name: true,
        hostname: true,
        vulnerableAppsCount: true,
        installedApps: {
          where: { cpe: { not: null } },
          select: { name: true, version: true, cpe: true },
        },
      },
      orderBy: { vulnerableAppsCount: 'desc' },
    });

    const allCpes = Array.from(
      new Set(
        devices.flatMap((d) =>
          d.installedApps.map((a) => a.cpe).filter((c): c is string => !!c),
        ),
      ),
    );

    const cacheEntries =
      allCpes.length > 0
        ? await db.cveCacheEntry.findMany({
            where: { cpe: { in: allCpes } },
            select: { cpe: true, vulns: true },
          })
        : [];

    const criticalByCpe = new Map<string, CachedVuln[]>();
    for (const entry of cacheEntries) {
      const all = entry.vulns as unknown as CachedVuln[];
      criticalByCpe.set(
        entry.cpe,
        all
          .filter((v) => v.cvssScore >= CRITICAL_CVSS_THRESHOLD)
          .sort((a, b) => b.cvssScore - a.cvssScore),
      );
    }

    const perDevice: PerDeviceVulnerability[] = devices.map((d) => {
      const apps: VulnerableAppRow[] = [];
      for (const app of d.installedApps) {
        if (!app.cpe) continue;
        const cves = criticalByCpe.get(app.cpe) ?? [];
        if (cves.length === 0) continue;
        apps.push({
          appName: app.name,
          version: app.version,
          topCves: cves.slice(0, 3).map((c) => ({
            cveId: c.cveId,
            cvssScore: c.cvssScore,
          })),
          totalCves: cves.length,
        });
      }
      return {
        deviceName: d.name,
        hostname: d.hostname,
        vulnerableAppsCount: d.vulnerableAppsCount ?? 0,
        vulnerableApps: apps,
      };
    });

    return {
      totalDevicesScanned: devices.length,
      devicesWithCriticalCves: perDevice.filter((d) => d.vulnerableAppsCount > 0)
        .length,
      perDevice,
    };
  }

  private async renderPdf(data: AuditEvidenceData): Promise<Buffer> {
    const pdf = await PDFDocument.create();
    const helv = await pdf.embedFont(StandardFonts.Helvetica);
    const helvBold = await pdf.embedFont(StandardFonts.HelveticaBold);

    const PAGE_W = 595;
    const PAGE_H = 842;
    const margin = 50;
    const lineHeight = 14;

    let page = pdf.addPage([PAGE_W, PAGE_H]);
    let y = PAGE_H - margin;

    const newPage = () => {
      page = pdf.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - margin;
    };

    const ensureSpace = (needed: number) => {
      if (y - needed < margin + 30) newPage();
    };

    const drawLine = (
      text: string,
      opts: {
        size?: number;
        font?: PDFFont;
        color?: ReturnType<typeof rgb>;
        x?: number;
        bottomGap?: number;
      } = {},
    ) => {
      const size = opts.size ?? 11;
      ensureSpace(size + 4);
      page.drawText(text, {
        x: opts.x ?? margin,
        y,
        size,
        font: opts.font ?? helv,
        color: opts.color ?? rgb(0, 0, 0),
      });
      y -= (opts.bottomGap ?? lineHeight);
    };

    drawLine('Endpoint Compliance Evidence', {
      size: 20,
      font: helvBold,
      bottomGap: 28,
    });
    drawLine(`${data.frameworkName} ${data.frameworkVersion}`, {
      size: 14,
      font: helvBold,
      color: rgb(0.2, 0.2, 0.2),
      bottomGap: 22,
    });
    drawLine(`Organization: ${data.organizationName}`);
    drawLine(`Generated: ${new Date().toISOString().slice(0, 19)}Z`, {
      bottomGap: 24,
    });

    drawLine('Summary', { size: 13, font: helvBold, bottomGap: 18 });
    drawLine(`Devices reporting: ${data.totalDevices}`);
    drawLine(`Evidence rows: ${data.totalEvidenceRows}`);
    drawLine(`Passing: ${data.passingRows}`);
    drawLine(`Failing: ${data.failingRows}`);
    drawLine(
      data.totalEvidenceRows > 0
        ? `Coverage: ${Math.round((data.passingRows / data.totalEvidenceRows) * 100)}%`
        : 'Coverage: n/a',
      { bottomGap: 24 },
    );

    drawLine('Per-requirement breakdown', {
      size: 13,
      font: helvBold,
      bottomGap: 18,
    });

    if (data.perRequirement.length === 0) {
      drawLine(
        'No device evidence has been produced for this framework yet.',
        { color: rgb(0.4, 0.4, 0.4) },
      );
    }

    for (const req of data.perRequirement) {
      ensureSpace(40);
      const heading = req.identifier
        ? `${req.identifier} — ${req.requirementName}`
        : req.requirementName;
      const headingLines = wrapLine(heading, helvBold, 11, PAGE_W - 2 * margin);
      for (const line of headingLines) {
        drawLine(line, { font: helvBold });
      }
      drawLine(`Passing: ${req.passing} | Failing: ${req.failing}`, {
        size: 10,
        color: rgb(0.3, 0.3, 0.3),
      });

      for (const dev of req.devices) {
        ensureSpace(lineHeight);
        const status = dev.passed ? 'PASS' : 'FAIL';
        const color = dev.passed ? rgb(0.05, 0.55, 0.25) : rgb(0.7, 0.15, 0.15);
        page.drawText(`  [${status}]`, {
          x: margin,
          y,
          size: 10,
          font: helvBold,
          color,
        });
        const tail = `${dev.deviceName} (${dev.hostname})${
          dev.memberEmail ? ` · ${dev.memberEmail}` : ''
        } · ${dev.checkType} · ${dev.lastCheckIn.toISOString().slice(0, 10)}`;
        page.drawText(tail, {
          x: margin + 50,
          y,
          size: 10,
          font: helv,
        });
        y -= lineHeight;
      }
      y -= 8;
    }

    if (data.vulnerabilitySummary.totalDevicesScanned > 0) {
      ensureSpace(60);
      drawLine('Vulnerable software (NVD CVE matching)', {
        size: 13,
        font: helvBold,
        bottomGap: 18,
      });

      drawLine(
        `Devices with inventory scanned: ${data.vulnerabilitySummary.totalDevicesScanned}`,
      );
      drawLine(
        `Devices with at least one critical (CVSS ≥ ${CRITICAL_CVSS_THRESHOLD}) CVE: ${data.vulnerabilitySummary.devicesWithCriticalCves}`,
        { bottomGap: 18 },
      );

      for (const dev of data.vulnerabilitySummary.perDevice) {
        ensureSpace(40);
        const deviceHeading = `${dev.deviceName} (${dev.hostname}) — ${dev.vulnerableAppsCount} vulnerable app${dev.vulnerableAppsCount === 1 ? '' : 's'}`;
        drawLine(deviceHeading, { font: helvBold, size: 11 });

        if (dev.vulnerableApps.length === 0) {
          drawLine('  All scanned apps clean', {
            size: 10,
            color: rgb(0.05, 0.55, 0.25),
            bottomGap: 12,
          });
          continue;
        }

        for (const app of dev.vulnerableApps) {
          ensureSpace(lineHeight * 2);
          drawLine(`  ${app.appName} ${app.version}  (${app.totalCves} CVEs)`, {
            size: 10,
            color: rgb(0.7, 0.15, 0.15),
            font: helvBold,
          });
          for (const cve of app.topCves) {
            drawLine(`    [${cve.cvssScore.toFixed(1)}] ${cve.cveId}`, {
              size: 9,
              color: rgb(0.3, 0.3, 0.3),
            });
          }
        }
        y -= 6;
      }
    }

    const pages = pdf.getPages();
    pages.forEach((p, i) => {
      const text = `Page ${i + 1} of ${pages.length}  ·  matproof.com`;
      p.drawText(text, {
        x: PAGE_W / 2 - helv.widthOfTextAtSize(text, 8) / 2,
        y: 20,
        size: 8,
        font: helv,
        color: rgb(0.5, 0.5, 0.5),
      });
    });

    const bytes = await pdf.save();
    return Buffer.from(bytes);
  }
}

function wrapLine(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(test, size) > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}
