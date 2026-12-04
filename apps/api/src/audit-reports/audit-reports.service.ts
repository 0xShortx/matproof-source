import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { db, AuditReportStatus } from '@matproof/db';
import { CreateAuditReportDto } from './dto/create-audit-report.dto';
import { UpdateAuditReportDto } from './dto/update-audit-report.dto';

const reportInclude = {
  preparedBy: {
    include: { user: { select: { id: true, name: true, email: true, image: true } } },
  },
  approvedBy: {
    include: { user: { select: { id: true, name: true, email: true, image: true } } },
  },
  auditPlan: { select: { id: true, name: true, status: true } },
  reportFindings: {
    include: {
      finding: {
        select: {
          id: true,
          content: true,
          status: true,
          severity: true,
          type: true,
          correctiveActions: {
            select: { id: true, title: true, status: true },
          },
        },
      },
    },
    orderBy: { order: 'asc' as const },
  },
} as const;

@Injectable()
export class AuditReportsService {
  private readonly logger = new Logger(AuditReportsService.name);

  async findAll(organizationId: string) {
    return db.auditReport.findMany({
      where: { organizationId },
      include: reportInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(organizationId: string, reportId: string) {
    const report = await db.auditReport.findFirst({
      where: { id: reportId, organizationId },
      include: reportInclude,
    });
    if (!report) throw new NotFoundException(`Report ${reportId} not found`);
    return report;
  }

  async create(organizationId: string, memberId: string, dto: CreateAuditReportDto) {
    return db.auditReport.create({
      data: {
        title: dto.title,
        type: dto.type,
        auditPlanId: dto.auditPlanId,
        auditPeriodStart: dto.auditPeriodStart ? new Date(dto.auditPeriodStart) : undefined,
        auditPeriodEnd: dto.auditPeriodEnd ? new Date(dto.auditPeriodEnd) : undefined,
        executiveSummary: dto.executiveSummary,
        scope: dto.scope,
        methodology: dto.methodology,
        preparedById: memberId,
        organizationId,
      },
      include: reportInclude,
    });
  }

  async update(organizationId: string, reportId: string, dto: UpdateAuditReportDto) {
    await this.findById(organizationId, reportId);
    return db.auditReport.update({
      where: { id: reportId },
      data: {
        ...(dto.title !== undefined && { title: dto.title }),
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.version !== undefined && { version: dto.version }),
        ...(dto.executiveSummary !== undefined && { executiveSummary: dto.executiveSummary }),
        ...(dto.scope !== undefined && { scope: dto.scope }),
        ...(dto.methodology !== undefined && { methodology: dto.methodology }),
        ...(dto.systemDescription !== undefined && { systemDescription: dto.systemDescription }),
        ...(dto.controlEnvironment !== undefined && { controlEnvironment: dto.controlEnvironment }),
        ...(dto.findingsSummary !== undefined && { findingsSummary: dto.findingsSummary }),
        ...(dto.recommendations !== undefined && { recommendations: dto.recommendations }),
        ...(dto.conclusion !== undefined && { conclusion: dto.conclusion }),
        ...(dto.auditPeriodStart !== undefined && {
          auditPeriodStart: dto.auditPeriodStart ? new Date(dto.auditPeriodStart) : null,
        }),
        ...(dto.auditPeriodEnd !== undefined && {
          auditPeriodEnd: dto.auditPeriodEnd ? new Date(dto.auditPeriodEnd) : null,
        }),
        ...(dto.reportDate !== undefined && {
          reportDate: dto.reportDate ? new Date(dto.reportDate) : null,
        }),
      },
      include: reportInclude,
    });
  }

  async approve(organizationId: string, reportId: string, memberId: string) {
    const report = await this.findById(organizationId, reportId);
    if (report.status !== AuditReportStatus.in_review) {
      throw new BadRequestException('Report must be in_review to approve');
    }
    return db.auditReport.update({
      where: { id: reportId },
      data: {
        status: AuditReportStatus.approved,
        approvedById: memberId,
        reportDate: new Date(),
      },
      include: reportInclude,
    });
  }

  async generate(organizationId: string, reportId: string) {
    const report = await this.findById(organizationId, reportId);

    // Auto-populate sections from org data
    const [org, findings, policies, risks] = await Promise.all([
      db.organization.findUnique({ where: { id: organizationId }, select: { name: true } }),
      db.finding.findMany({
        where: { organizationId },
        select: { id: true, content: true, status: true, severity: true, type: true },
      }),
      db.policy.findMany({
        where: { organizationId },
        select: { id: true, name: true, status: true },
      }),
      db.risk.findMany({
        where: { organizationId },
        select: { id: true, title: true, status: true, likelihood: true, impact: true },
      }),
    ]);

    const openFindings = findings.filter((f) => f.status !== 'closed');
    const closedFindings = findings.filter((f) => f.status === 'closed');

    let doraSummaryAddendum = '';

    // Query DORA-specific data when report type is dora
    if (report.type === 'dora') {
      try {
        const [incidents, vendors] = await Promise.all([
          db.iCTIncident.findMany({
            where: { organizationId },
            select: {
              id: true,
              status: true,
              severity: true,
              bafinReportRequired: true,
              bafinInitialReportAt: true,
              detectedAt: true,
              resolvedAt: true,
            },
          }),
          db.vendor.findMany({
            where: { organizationId },
            select: { id: true, criticality: true, exitStrategyStatus: true },
          }),
        ]);

        const bafinRequired = incidents.filter((i) => i.bafinReportRequired);
        const bafinMissed = bafinRequired.filter((i) => {
          if (!i.detectedAt || i.bafinInitialReportAt) return false;
          const deadline = new Date(i.detectedAt.getTime() + 4 * 60 * 60 * 1000);
          return new Date() > deadline;
        });

        doraSummaryAddendum =
          `\n\nDORA-Specific Summary:\n` +
          `- ${incidents.length} ICT incidents recorded\n` +
          `- ${bafinRequired.length} incidents required BaFin reporting\n` +
          `- ${vendors.length} ICT third-party providers registered\n` +
          `- ${risks.length} risks tracked in the ICT risk register`;
      } catch (error) {
        this.logger.warn('Failed to query DORA-specific data for report generation', error);
      }
    }

    const generatedSummary = `[AUTO-GENERATED - This is a draft summary generated by Matproof software. It does not constitute an independent audit. All content must be reviewed and verified by a qualified auditor before distribution.]\n\n` +
      `This report covers the audit for ${org?.name || 'the organization'}. ` +
      `A total of ${findings.length} findings were identified, of which ${closedFindings.length} have been resolved. ` +
      `${openFindings.length} findings remain open. ` +
      `The organization maintains ${policies.length} policies and tracks ${risks.length} risks.` +
      doraSummaryAddendum;

    const generatedFindingsSummary = findings.length > 0
      ? `${findings.filter((f) => f.severity === 'critical').length} critical, ` +
        `${findings.filter((f) => f.severity === 'high').length} high, ` +
        `${findings.filter((f) => f.severity === 'medium').length} medium, ` +
        `${findings.filter((f) => f.severity === 'low').length} low, ` +
        `${findings.filter((f) => f.severity === 'informational').length} informational findings.`
      : 'No findings were identified during this audit.';

    return db.auditReport.update({
      where: { id: reportId },
      data: {
        executiveSummary: report.executiveSummary || generatedSummary,
        findingsSummary: report.findingsSummary || generatedFindingsSummary,
        generatedAt: new Date(),
      },
      include: reportInclude,
    });
  }

  /**
   * Build DORA-specific data for PDF generation.
   * Called by the controller when exporting a DORA report as PDF.
   */
  async buildDoraReportData(organizationId: string) {
    const likelihoodScore: Record<string, number> = {
      very_unlikely: 1,
      unlikely: 2,
      possible: 3,
      likely: 4,
      very_likely: 5,
    };

    const impactScore: Record<string, number> = {
      insignificant: 1,
      minor: 2,
      moderate: 3,
      major: 4,
      severe: 5,
    };

    const [incidents, vendors, risks] = await Promise.all([
      db.iCTIncident.findMany({
        where: { organizationId },
        select: {
          id: true,
          status: true,
          severity: true,
          bafinReportRequired: true,
          bafinInitialReportAt: true,
          detectedAt: true,
          resolvedAt: true,
        },
      }),
      db.vendor.findMany({
        where: { organizationId },
        select: { id: true, criticality: true, exitStrategyStatus: true },
      }),
      db.risk.findMany({
        where: { organizationId },
        select: { id: true, status: true, likelihood: true, impact: true },
      }),
    ]);

    // Incident summary
    const bySeverity: Record<string, number> = {};
    const byIncidentStatus: Record<string, number> = {};
    let totalResolutionMs = 0;
    let resolvedCount = 0;

    for (const inc of incidents) {
      bySeverity[inc.severity] = (bySeverity[inc.severity] || 0) + 1;
      byIncidentStatus[inc.status] = (byIncidentStatus[inc.status] || 0) + 1;
      if (inc.detectedAt && inc.resolvedAt) {
        totalResolutionMs += inc.resolvedAt.getTime() - inc.detectedAt.getTime();
        resolvedCount++;
      }
    }

    const bafinRequired = incidents.filter((i) => i.bafinReportRequired);
    const bafinMissed = bafinRequired.filter((i) => {
      if (!i.detectedAt || i.bafinInitialReportAt) return false;
      const deadline = new Date(i.detectedAt.getTime() + 4 * 60 * 60 * 1000);
      return new Date() > deadline;
    });

    const doraIncidents = {
      total: incidents.length,
      bySeverity,
      byStatus: byIncidentStatus,
      bafinReportsRequired: bafinRequired.length,
      bafinReportsMissed: bafinMissed.length,
      averageResolutionHours: resolvedCount > 0 ? totalResolutionMs / resolvedCount / (1000 * 60 * 60) : null,
    };

    // Vendor summary
    const doraVendors = {
      total: vendors.length,
      critical: vendors.filter((v) => v.criticality === 'critical').length,
      important: vendors.filter((v) => v.criticality === 'important').length,
      standard: vendors.filter((v) => v.criticality === 'standard').length,
      withExitStrategy: vendors.filter(
        (v) => v.exitStrategyStatus === 'documented' || v.exitStrategyStatus === 'tested',
      ).length,
    };

    // Risk summary
    const byRiskStatus: Record<string, number> = {};
    let highRisks = 0;
    let mediumRisks = 0;
    let lowRisks = 0;

    for (const risk of risks) {
      byRiskStatus[risk.status] = (byRiskStatus[risk.status] || 0) + 1;
      const score = (likelihoodScore[risk.likelihood] || 1) * (impactScore[risk.impact] || 1);
      if (score >= 15) highRisks++;
      else if (score >= 8) mediumRisks++;
      else lowRisks++;
    }

    const doraRisks = {
      total: risks.length,
      byStatus: byRiskStatus,
      highRisks,
      mediumRisks,
      lowRisks,
    };

    return { doraIncidents, doraVendors, doraRisks };
  }

  async linkFinding(
    organizationId: string,
    reportId: string,
    findingId: string,
    order: number = 0,
  ) {
    await this.findById(organizationId, reportId);
    return db.reportFinding.create({
      data: { auditReportId: reportId, findingId, order },
    });
  }

  async unlinkFinding(organizationId: string, reportId: string, findingId: string) {
    await this.findById(organizationId, reportId);
    await db.reportFinding.deleteMany({
      where: { auditReportId: reportId, findingId },
    });
    return { message: 'Finding unlinked from report' };
  }

  async updateFindingOrder(
    organizationId: string,
    reportId: string,
    findings: { findingId: string; order: number; includeInReport?: boolean; reportNote?: string }[],
  ) {
    await this.findById(organizationId, reportId);
    await Promise.all(
      findings.map((f) =>
        db.reportFinding.updateMany({
          where: { auditReportId: reportId, findingId: f.findingId },
          data: {
            order: f.order,
            ...(f.includeInReport !== undefined && { includeInReport: f.includeInReport }),
            ...(f.reportNote !== undefined && { reportNote: f.reportNote }),
          },
        }),
      ),
    );
    return this.findById(organizationId, reportId);
  }

  async delete(organizationId: string, reportId: string) {
    await this.findById(organizationId, reportId);
    await db.auditReport.delete({ where: { id: reportId } });
    return { message: 'Report deleted successfully' };
  }
}
