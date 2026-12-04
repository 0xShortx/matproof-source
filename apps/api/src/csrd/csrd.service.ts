import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import {
  db,
  SanctionsStatus,
  LeiVerificationStatus,
  EsgEventType,
  DueDiligenceStatus,
  CsrdQuestionnaireStatus,
} from '@matproof/db';
import * as React from 'react';
import { tasks } from '@trigger.dev/sdk';
import ExcelJS from 'exceljs';
import { UpsertEsgProfileDto } from './dto/upsert-esg-profile.dto';
import { UpsertDmaDto } from './dto/upsert-dma.dto';
import { CreateCsrdQuestionnaireDto } from './dto/create-questionnaire.dto';
import { UpdateDeadlinesDto } from './dto/update-deadlines.dto';
import { generateXbrlReport } from './xbrl/csrd-xbrl-mapper';
import {
  screenCompanyAgainstSanctions,
  type SanctionsMatch,
} from './opensanctions';
import {
  QUESTIONNAIRE_TEMPLATES,
  type QuestionnaireTemplate,
} from './questionnaire-templates';
import { generateSupplierAccessToken } from './csrd-portal.controller';
import { sendEmail } from '../email/resend';
import { CsrdQuestionnaireInvitationEmail } from '../email/templates/csrd-questionnaire-invitation';

@Injectable()
export class CsrdService {
  private readonly logger = new Logger(CsrdService.name);

  // ─── ESG Profile ────────────────────────────────────────────────────────────

  async getOrCreateEsgProfile(vendorId: string, organizationId: string) {
    // Verify vendor belongs to org — fetch all fields needed for task wiring
    const vendor = await db.vendor.findFirst({
      where: { id: vendorId, organizationId },
      select: { id: true, name: true, leiCode: true, providerCountry: true },
    });
    if (!vendor) throw new NotFoundException(`Vendor ${vendorId} not found`);

    const existing = await db.vendorEsgProfile.findUnique({
      where: { vendorId },
      include: {
        scope3Inventory: { orderBy: { reportingYear: 'desc' } },
        questionnaires: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
    });

    if (existing) return existing;

    // Create fresh profile
    const profile = await db.vendorEsgProfile.create({
      data: { vendorId },
      include: {
        scope3Inventory: true,
        questionnaires: true,
      },
    });

    await this.logEsgEvent(vendorId, EsgEventType.due_diligence_started, {
      summary: 'ESG profile created — background enrichment queued',
      data: { profileId: profile.id },
      source: 'platform',
    });

    // ── Fire-and-forget background enrichment tasks ────────────────────────
    // All wrapped in try/catch so profile creation never fails due to task errors.
    void this.triggerEsgEnrichmentPipeline(vendor);

    return profile;
  }

  /**
   * Trigger all background ESG enrichment tasks for a newly created profile.
   * Called once per profile creation — idempotent tasks handle re-runs safely.
   *
   * 1. Sanctions screening (CSDDD Art. 7) — always
   * 2. Wikirate ESG enrichment — always (free API, CC BY 4.0)
   * 3. GLEIF LEI verification — only if vendor has a LEI code
   * 4. Country risk scoring — only if vendor has a providerCountry
   */
  private async triggerEsgEnrichmentPipeline(vendor: {
    id: string;
    name: string;
    leiCode: string | null;
    providerCountry: string | null;
  }) {
    const triggers: Promise<unknown>[] = [
      // Sanctions screening
      tasks
        .trigger('csrd-screen-single-vendor', {
          vendorId: vendor.id,
          vendorName: vendor.name,
          leiCode: vendor.leiCode ?? undefined,
        })
        .catch((err) => this.logger.warn(`Sanctions task trigger failed for ${vendor.id}`, err)),

      // Wikirate ESG enrichment
      tasks
        .trigger('csrd-wikirate-enrichment', {
          vendorId: vendor.id,
          vendorName: vendor.name,
        })
        .catch((err) => this.logger.warn(`Wikirate task trigger failed for ${vendor.id}`, err)),
    ];

    // LEI verification — only when LEI code is present
    if (vendor.leiCode) {
      triggers.push(
        tasks
          .trigger('csrd-lei-verification', {
            vendorId: vendor.id,
            leiCode: vendor.leiCode,
          })
          .catch((err) => this.logger.warn(`LEI task trigger failed for ${vendor.id}`, err)),
      );
    }

    // Country risk scoring — only when country is known
    if (vendor.providerCountry) {
      triggers.push(
        tasks
          .trigger('csrd-country-risk-scoring', {
            vendorId: vendor.id,
            countryCode: vendor.providerCountry,
          })
          .catch((err) =>
            this.logger.warn(`Country risk task trigger failed for ${vendor.id}`, err),
          ),
      );
    }

    await Promise.allSettled(triggers);

    this.logger.log(
      `ESG enrichment pipeline queued for vendor ${vendor.id} (${triggers.length} tasks)`,
    );
  }

  /**
   * Set or update the vendor's operating country and re-trigger country risk scoring.
   * providerCountry lives on the Vendor model (ISO2 code, e.g. "DE", "CN").
   */
  async setVendorCountry(vendorId: string, organizationId: string, countryCode: string) {
    const vendor = await this.verifyVendorOwnership(vendorId, organizationId);

    await db.vendor.update({
      where: { id: vendorId },
      data: { providerCountry: countryCode.toUpperCase().substring(0, 2) },
    });

    await this.logEsgEvent(vendorId, EsgEventType.manual_note, {
      summary: `Operating country set to ${countryCode.toUpperCase()} — re-scoring country risk`,
      data: { countryCode },
      source: 'manual',
    });

    // Re-trigger country risk scoring
    void tasks
      .trigger('csrd-country-risk-scoring', { vendorId, countryCode })
      .catch((err) => this.logger.warn(`Country risk re-trigger failed for ${vendorId}`, err));

    return { vendorId, countryCode };
  }

  async updateEsgProfile(
    vendorId: string,
    organizationId: string,
    dto: UpsertEsgProfileDto,
  ) {
    await this.verifyVendorOwnership(vendorId, organizationId);

    const profile = await db.vendorEsgProfile.upsert({
      where: { vendorId },
      create: { vendorId, ...dto },
      update: dto,
    });

    await this.logEsgEvent(vendorId, EsgEventType.manual_note, {
      summary: 'ESG profile updated manually',
      data: dto as Record<string, unknown>,
      source: 'manual',
    });

    return profile;
  }

  // ─── Sanctions Screening (via OpenSanctions API) ─────────────────────────────

  async screenVendorSanctions(vendorId: string, organizationId: string) {
    const vendor = await this.verifyVendorOwnership(vendorId, organizationId);

    const profile = await db.vendorEsgProfile.upsert({
      where: { vendorId },
      create: { vendorId },
      update: {},
    });

    try {
      const matches = await this.callOpenSanctions(vendor.name, vendor.leiCode);

      const hasMatch = matches.length > 0;
      const status = hasMatch
        ? SanctionsStatus.potential_match
        : SanctionsStatus.clear;

      const updated = await db.vendorEsgProfile.update({
        where: { vendorId },
        data: {
          sanctionsStatus: status,
          sanctionsLastChecked: new Date(),
          sanctionsMatchCount: matches.length,
          sanctionsMatchData: matches.length > 0 ? matches : undefined,
        },
      });

      const eventType = hasMatch
        ? EsgEventType.sanctions_match_found
        : EsgEventType.sanctions_check_clear;

      await this.logEsgEvent(vendorId, eventType, {
        summary: hasMatch
          ? `${matches.length} potential sanctions match(es) found for "${vendor.name}"`
          : `Sanctions screening clear for "${vendor.name}"`,
        data: { matchCount: matches.length, matches },
        source: 'opensanctions_api',
      });

      return updated;
    } catch (error) {
      this.logger.error(`Sanctions screening failed for vendor ${vendorId}`, error);
      throw error;
    }
  }

  /**
   * Call OpenSanctions API to screen entity by name and optional LEI.
   * POST https://api.opensanctions.org/match/sanctions (see ./opensanctions.ts for the filter rules)
   * Docs: https://www.opensanctions.org/api/
   */
  private async callOpenSanctions(
    entityName: string,
    leiCode?: string | null,
  ): Promise<SanctionsMatch[]> {
    const { matches } = await screenCompanyAgainstSanctions({
      name: entityName,
      leiCode,
      apiKey: process.env.OPENSANCTIONS_API_KEY,
    });
    return matches;
  }

  // ─── GLEIF LEI Verification ──────────────────────────────────────────────────

  async verifyLei(vendorId: string, organizationId: string) {
    const vendor = await this.verifyVendorOwnership(vendorId, organizationId);

    if (!vendor.leiCode) {
      throw new BadRequestException('Vendor has no LEI code set. Add a LEI code first.');
    }

    try {
      const leiData = await this.callGleifApi(vendor.leiCode);

      const regStatus = (leiData as { registration?: { status?: string } } | null)
        ?.registration?.status;

      const status = leiData
        ? regStatus === 'LAPSED'
          ? LeiVerificationStatus.lapsed
          : LeiVerificationStatus.verified
        : LeiVerificationStatus.invalid;

      const updated = await db.vendorEsgProfile.upsert({
        where: { vendorId },
        create: {
          vendorId,
          leiVerifiedAt: new Date(),
          leiVerificationStatus: status,
          leiData: leiData ?? undefined,
        },
        update: {
          leiVerifiedAt: new Date(),
          leiVerificationStatus: status,
          leiData: leiData ?? undefined,
        },
      });

      const eventType =
        status === LeiVerificationStatus.verified
          ? EsgEventType.lei_verified
          : EsgEventType.lei_invalid;

      await this.logEsgEvent(vendorId, eventType, {
        summary: `LEI ${vendor.leiCode} ${status === LeiVerificationStatus.verified ? 'verified' : 'invalid/lapsed'}`,
        data: { leiCode: vendor.leiCode, status, leiData },
        source: 'gleif_api',
      });

      return updated;
    } catch (error) {
      this.logger.error(`GLEIF verification failed for vendor ${vendorId}`, error);
      throw error;
    }
  }

  /**
   * Call GLEIF LEI API (free, no auth required).
   * GET https://api.gleif.org/api/v1/lei-records/{lei}
   * Docs: https://documenter.getpostman.com/view/7679680/SVYrrxuU
   */
  private async callGleifApi(leiCode: string): Promise<Record<string, unknown> | null> {
    const url = `https://api.gleif.org/api/v1/lei-records/${encodeURIComponent(leiCode)}`;
    const response = await fetch(url, {
      headers: { Accept: 'application/vnd.api+json' },
    });

    if (response.status === 404) return null;

    if (!response.ok) {
      throw new Error(`GLEIF API error ${response.status}`);
    }

    const data = await response.json() as { data: { attributes: Record<string, unknown> } };
    return data.data?.attributes ?? null;
  }

  // ─── Double Materiality Assessment ───────────────────────────────────────────

  async getDma(organizationId: string, reportingYear: number) {
    return db.csrdDmaAssessment.findUnique({
      where: {
        organizationId_reportingYear: { organizationId, reportingYear },
      },
    });
  }

  async upsertDma(organizationId: string, dto: UpsertDmaDto) {
    const { reportingYear, ...rest } = dto;

    return db.csrdDmaAssessment.upsert({
      where: {
        organizationId_reportingYear: { organizationId, reportingYear },
      },
      create: {
        organizationId,
        reportingYear,
        ...rest,
        completedAt:
          rest.status === 'completed' ? new Date() : undefined,
      },
      update: {
        ...rest,
        completedAt:
          rest.status === 'completed' ? new Date() : undefined,
      },
    });
  }

  // ─── ESG Questionnaires ───────────────────────────────────────────────────────

  async getQuestionnaires(vendorId: string, organizationId: string) {
    await this.verifyVendorOwnership(vendorId, organizationId);

    const profile = await db.vendorEsgProfile.findUnique({ where: { vendorId } });
    if (!profile) return [];

    return db.csrdVendorQuestionnaire.findMany({
      where: { vendorEsgProfileId: profile.id, organizationId },
      include: {
        responses: { select: { id: true, questionKey: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createQuestionnaire(
    organizationId: string,
    dto: CreateCsrdQuestionnaireDto,
  ) {
    const profile = await db.vendorEsgProfile.findUnique({
      where: { id: dto.vendorEsgProfileId },
      include: { vendor: { select: { organizationId: true, id: true } } },
    });

    if (!profile || profile.vendor.organizationId !== organizationId) {
      throw new NotFoundException('ESG profile not found');
    }

    const template = QUESTIONNAIRE_TEMPLATES[dto.questionnaireType];
    if (!template) {
      throw new BadRequestException(`Unknown questionnaire type: ${dto.questionnaireType}`);
    }

    const questionnaire = await db.csrdVendorQuestionnaire.create({
      data: {
        vendorEsgProfileId: dto.vendorEsgProfileId,
        organizationId,
        questionnaireType: dto.questionnaireType,
        reportingYear: dto.reportingYear,
        sentToEmail: dto.sentToEmail,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        status: dto.sentToEmail
          ? CsrdQuestionnaireStatus.sent
          : CsrdQuestionnaireStatus.draft,
        sentAt: dto.sentToEmail ? new Date() : undefined,
        // Generate secure token whenever an email is provided — enables portal access link
        supplierAccessToken: dto.sentToEmail ? generateSupplierAccessToken() : undefined,
        totalQuestions: template.questions.length,
      },
    });

    // Populate response rows (one per question) so the supplier can fill them in
    await this.populateQuestionnaireResponses(questionnaire.id, template);

    await this.logEsgEvent(profile.vendor.id, EsgEventType.questionnaire_sent, {
      summary: `${dto.questionnaireType} questionnaire created (${template.questions.length} questions)`,
      data: {
        questionnaireId: questionnaire.id,
        type: dto.questionnaireType,
        questionCount: template.questions.length,
      },
      source: 'platform',
    });

    // Send email if a recipient address and token were set
    if (dto.sentToEmail && questionnaire.supplierAccessToken) {
      void this.sendQuestionnaireInvitationEmail(
        dto.sentToEmail,
        questionnaire.supplierAccessToken,
        dto.questionnaireType,
        dto.reportingYear,
        dto.dueDate,
        organizationId,
      );
    }

    return questionnaire;
  }

  private async sendQuestionnaireInvitationEmail(
    to: string,
    token: string,
    questionnaireType: string,
    reportingYear: number,
    dueDate: string | undefined,
    organizationId: string,
  ) {
    try {
      // Look up organization name for the email
      const org = await db.organization.findUnique({
        where: { id: organizationId },
        select: { name: true },
      });
      const organizationName = org?.name ?? 'Your customer';

      const portalBase = process.env.PORTAL_URL ?? 'https://portal.matproof.com';
      const portalUrl = `${portalBase}/en/csrd/${token}`;

      const dueDateFormatted = dueDate
        ? new Date(dueDate).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })
        : undefined;

      await sendEmail({
        to,
        subject: `[Action Required] ESG Questionnaire from ${organizationName} — FY${reportingYear}`,
        react: React.createElement(CsrdQuestionnaireInvitationEmail, {
          supplierEmail: to,
          organizationName,
          questionnaireType,
          reportingYear,
          portalUrl,
          dueDate: dueDateFormatted,
        }),
      });

      this.logger.log(`Questionnaire invitation email sent to ${to}`);
    } catch (err) {
      // Never let email failure block questionnaire creation
      this.logger.error(`Failed to send questionnaire invitation email to ${to}`, err);
    }
  }

  // ─── Questionnaire Templates ──────────────────────────────────────────────────

  getTemplates(): QuestionnaireTemplate[] {
    return Object.values(QUESTIONNAIRE_TEMPLATES);
  }

  getTemplate(type: QuestionnaireTemplate['type']): QuestionnaireTemplate {
    const template = QUESTIONNAIRE_TEMPLATES[type];
    if (!template) throw new NotFoundException(`Questionnaire template not found: ${type}`);
    return template;
  }

  /**
   * Create one CsrdQuestionnaireResponse row per question in the template.
   * These start as 'pending' and are filled in by the supplier.
   */
  private async populateQuestionnaireResponses(
    questionnaireId: string,
    template: QuestionnaireTemplate,
  ) {
    const rows = template.questions.map((q) => ({
      questionnaireId,
      questionKey: q.key,
      questionText: q.text,
      esrsRef: q.esrsRef,
      questionType: q.type,
    }));

    await db.csrdQuestionnaireResponse.createMany({ data: rows });
  }

  // ─── Monitoring Logs ──────────────────────────────────────────────────────────

  async getMonitoringLogs(vendorId: string, organizationId: string, limit = 50) {
    await this.verifyVendorOwnership(vendorId, organizationId);

    return db.esgMonitoringLog.findMany({
      where: { vendorId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────────

  private async verifyVendorOwnership(vendorId: string, organizationId: string) {
    const vendor = await db.vendor.findFirst({
      where: { id: vendorId, organizationId },
      select: { id: true, name: true, leiCode: true, organizationId: true },
    });
    if (!vendor) throw new NotFoundException(`Vendor ${vendorId} not found`);
    return vendor;
  }

  private async logEsgEvent(
    vendorId: string,
    eventType: EsgEventType,
    payload: { summary: string; data: unknown; source?: string; triggeredBy?: string },
  ) {
    try {
      await db.esgMonitoringLog.create({
        data: {
          vendorId,
          eventType,
          summary: payload.summary,
          data: payload.data as object,
          source: payload.source,
          triggeredBy: payload.triggeredBy,
        },
      });
    } catch (err) {
      // Never let audit logging break the main flow
      this.logger.error('Failed to write ESG monitoring log', err);
    }
  }

  // ─── Org-Level CSRD Report ───────────────────────────────────────────────────

  async getCsrdReport(organizationId: string, reportingYear?: number) {
    const year = reportingYear ?? new Date().getFullYear() - 1;

    // Three flat queries — avoid nested includes (Prisma Accelerate loses TS inference)
    const [totalVendors, vendors, profiles, questionnaires, scope3Rows] = await Promise.all([
      db.vendor.count({ where: { organizationId } }),
      db.vendor.findMany({
        where: { organizationId },
        select: { id: true, name: true, category: true, criticality: true, providerCountry: true },
        orderBy: { name: 'asc' },
      }),
      db.vendorEsgProfile.findMany({
        where: { vendor: { organizationId } },
        select: {
          id: true,
          vendorId: true,
          dueDiligenceStatus: true,
          employeeCount: true,
          isValueChainCapped: true,
          scope3TotalTco2e: true,
          sanctionsStatus: true,
          leiVerificationStatus: true,
          hasAntiCorruptionPolicy: true,
          hasWhistleblowerChannel: true,
        },
      }),
      db.csrdVendorQuestionnaire.findMany({
        where: { organization: { id: organizationId } },
        select: {
          id: true,
          vendorEsgProfileId: true,
          questionnaireType: true,
          status: true,
          reportingYear: true,
          answeredQuestions: true,
          totalQuestions: true,
          createdAt: true,
          sentToEmail: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      db.csrdScope3Inventory.findMany({
        where: { reportingYear: year, vendorEsgProfile: { vendor: { organizationId } } },
        select: { category: true, totalEmissionsTco2e: true },
      }),
    ]);

    // Index profiles and questionnaires by their FK
    const profileByVendorId = new Map(profiles.map((p: any) => [p.vendorId, p] as const));
    // Keep only the latest questionnaire per ESG profile
    const latestQByProfileId = new Map<string, typeof questionnaires[number]>();
    for (const q of questionnaires) {
      if (!latestQByProfileId.has(q.vendorEsgProfileId)) {
        latestQByProfileId.set(q.vendorEsgProfileId, q);
      }
    }

    // Build per-vendor rows (only vendors with ESG profile appear in the table)
    const vendorRows = vendors
      .map((v) => {
        const p = profileByVendorId.get(v.id) as any;
        if (!p) return null;
        return {
          id: v.id,
          name: v.name,
          category: v.category,
          criticality: v.criticality,
          country: v.providerCountry,
          dueDiligenceStatus: p.dueDiligenceStatus,
          employeeCount: p.employeeCount,
          isValueChainCapped: p.isValueChainCapped,
          scope3TotalTco2e: p.scope3TotalTco2e,
          sanctionsStatus: p.sanctionsStatus,
          leiVerificationStatus: p.leiVerificationStatus,
          hasAntiCorruptionPolicy: p.hasAntiCorruptionPolicy,
          hasWhistleblowerChannel: p.hasWhistleblowerChannel,
          latestQuestionnaire: latestQByProfileId.get(p.id) ?? null,
        };
      })
      .filter(Boolean);

    const withQuestionnaire = vendorRows.filter((v) => v!.latestQuestionnaire !== null);
    const submitted = withQuestionnaire.filter(
      (v) =>
        v!.latestQuestionnaire!.status === CsrdQuestionnaireStatus.submitted ||
        v!.latestQuestionnaire!.status === CsrdQuestionnaireStatus.under_review ||
        v!.latestQuestionnaire!.status === CsrdQuestionnaireStatus.completed,
    );

    // Scope 3 breakdown by category
    const scope3ByCat: Record<string, { tco2e: number; vendorCount: number }> = {};
    for (const row of scope3Rows) {
      const cat = String(row.category);
      if (!scope3ByCat[cat]) scope3ByCat[cat] = { tco2e: 0, vendorCount: 0 };
      scope3ByCat[cat].tco2e += row.totalEmissionsTco2e ?? 0;
      scope3ByCat[cat].vendorCount += 1;
    }
    const scope3Total = scope3Rows.reduce((s, r) => s + (r.totalEmissionsTco2e ?? 0), 0);

    // Questionnaire status breakdown
    const qStatusCounts: Record<string, number> = {};
    for (const v of withQuestionnaire) {
      const s = v!.latestQuestionnaire!.status;
      qStatusCounts[s] = (qStatusCounts[s] ?? 0) + 1;
    }

    const sanctionsHits = profiles.filter(
      (p) =>
        p.sanctionsStatus === SanctionsStatus.confirmed_match ||
        p.sanctionsStatus === SanctionsStatus.potential_match,
    ).length;
    const sanctionsClear = profiles.filter((p) => p.sanctionsStatus === SanctionsStatus.clear).length;

    return {
      reportingYear: year,
      summary: {
        totalVendors,
        withEsgProfile: profiles.length,
        withQuestionnaire: withQuestionnaire.length,
        questionnaireSubmitted: submitted.length,
        coverageRate: totalVendors > 0 ? Math.round((profiles.length / totalVendors) * 100) : 0,
        submissionRate:
          withQuestionnaire.length > 0
            ? Math.round((submitted.length / withQuestionnaire.length) * 100)
            : 0,
        scope3TotalTco2e: Math.round(scope3Total * 10) / 10,
        sanctionsHits,
        sanctionsClear,
      },
      questionnaireStatusBreakdown: qStatusCounts,
      scope3ByCategory: scope3ByCat,
      vendors: vendorRows,
    };
  }

  // ─── CSRD Report Export (Excel) ───────────────────────────────────────────────

  /**
   * Export the CSRD supply chain report as an Excel workbook.
   * Returns a Buffer ready to stream to the client.
   *
   * Worksheet 1: Summary KPIs
   * Worksheet 2: Vendor-level ESG data table (ESRS E1-6, S2, G1)
   * Worksheet 3: Scope 3 emissions by category
   */
  async exportCsrdReport(organizationId: string, reportingYear?: number): Promise<Buffer> {
    const report = await this.getCsrdReport(organizationId, reportingYear);

    const wb = new ExcelJS.Workbook();
    wb.creator = 'Matproof CSRD Platform';
    wb.created = new Date();

    // ── Sheet 1: Summary ──────────────────────────────────────────────────────
    const summarySheet = wb.addWorksheet('Summary');
    summarySheet.columns = [
      { header: 'Metric', key: 'metric', width: 40 },
      { header: 'Value', key: 'value', width: 20 },
    ];
    summarySheet.getRow(1).font = { bold: true };

    const s = report.summary;
    const summaryRows = [
      { metric: 'Reporting Year', value: report.reportingYear },
      { metric: 'Total Vendors', value: s.totalVendors },
      { metric: 'With ESG Profile', value: s.withEsgProfile },
      { metric: 'ESG Coverage Rate (%)', value: s.coverageRate },
      { metric: 'With Questionnaire', value: s.withQuestionnaire },
      { metric: 'Questionnaire Submitted', value: s.questionnaireSubmitted },
      { metric: 'Submission Rate (%)', value: s.submissionRate },
      { metric: 'Total Scope 3 Emissions (tCO₂e)', value: s.scope3TotalTco2e },
      { metric: 'Sanctions Hits', value: s.sanctionsHits },
      { metric: 'Sanctions Clear', value: s.sanctionsClear },
    ];
    summarySheet.addRows(summaryRows);

    // ── Sheet 2: Vendor Data ──────────────────────────────────────────────────
    const vendorSheet = wb.addWorksheet('Vendor ESG Data');
    vendorSheet.columns = [
      { header: 'Vendor Name', key: 'name', width: 35 },
      { header: 'Category', key: 'category', width: 20 },
      { header: 'Criticality', key: 'criticality', width: 15 },
      { header: 'Country', key: 'country', width: 10 },
      { header: 'Employees', key: 'employeeCount', width: 12 },
      { header: 'Value Chain Capped', key: 'isValueChainCapped', width: 20 },
      { header: 'Due Diligence Status', key: 'dueDiligenceStatus', width: 22 },
      { header: 'Sanctions Status', key: 'sanctionsStatus', width: 20 },
      { header: 'LEI Verification', key: 'leiVerificationStatus', width: 18 },
      { header: 'Anti-Corruption Policy', key: 'hasAntiCorruptionPolicy', width: 22 },
      { header: 'Whistleblower Channel', key: 'hasWhistleblowerChannel', width: 22 },
      { header: 'Scope 3 Total (tCO₂e)', key: 'scope3TotalTco2e', width: 22 },
      { header: 'Questionnaire Type', key: 'qType', width: 22 },
      { header: 'Questionnaire Status', key: 'qStatus', width: 22 },
      { header: 'Questions Answered', key: 'qAnswered', width: 20 },
      { header: 'Questions Total', key: 'qTotal', width: 16 },
    ];
    vendorSheet.getRow(1).font = { bold: true };

    for (const v of report.vendors) {
      if (!v) continue;
      vendorSheet.addRow({
        name: v.name,
        category: v.category ?? '',
        criticality: v.criticality ?? '',
        country: v.country ?? '',
        employeeCount: v.employeeCount ?? '',
        isValueChainCapped: v.isValueChainCapped ? 'Yes' : 'No',
        dueDiligenceStatus: v.dueDiligenceStatus ?? 'not_started',
        sanctionsStatus: v.sanctionsStatus ?? 'not_screened',
        leiVerificationStatus: v.leiVerificationStatus ?? 'not_verified',
        hasAntiCorruptionPolicy:
          v.hasAntiCorruptionPolicy == null ? '' : v.hasAntiCorruptionPolicy ? 'Yes' : 'No',
        hasWhistleblowerChannel:
          v.hasWhistleblowerChannel == null ? '' : v.hasWhistleblowerChannel ? 'Yes' : 'No',
        scope3TotalTco2e: v.scope3TotalTco2e ?? '',
        qType: v.latestQuestionnaire?.questionnaireType ?? '',
        qStatus: v.latestQuestionnaire?.status ?? '',
        qAnswered: v.latestQuestionnaire?.answeredQuestions ?? '',
        qTotal: v.latestQuestionnaire?.totalQuestions ?? '',
      });
    }

    // ── Sheet 3: Scope 3 by Category ─────────────────────────────────────────
    const scope3Sheet = wb.addWorksheet('Scope 3 by Category');
    scope3Sheet.columns = [
      { header: 'Category', key: 'category', width: 40 },
      { header: 'Total tCO₂e', key: 'tco2e', width: 18 },
      { header: 'Vendor Count', key: 'vendorCount', width: 15 },
    ];
    scope3Sheet.getRow(1).font = { bold: true };

    for (const [category, data] of Object.entries(report.scope3ByCategory)) {
      scope3Sheet.addRow({
        category: category.replace(/_/g, ' '),
        tco2e: Math.round(data.tco2e * 10) / 10,
        vendorCount: data.vendorCount,
      });
    }

    // ── Sheet 4: Questionnaire Status Breakdown ───────────────────────────────
    const qStatusSheet = wb.addWorksheet('Questionnaire Status');
    qStatusSheet.columns = [
      { header: 'Status', key: 'status', width: 25 },
      { header: 'Count', key: 'count', width: 12 },
    ];
    qStatusSheet.getRow(1).font = { bold: true };

    for (const [status, count] of Object.entries(report.questionnaireStatusBreakdown)) {
      qStatusSheet.addRow({ status, count });
    }

    const buffer = await wb.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

  // ─── Materiality Auto-Suggest ─────────────────────────────────────────────────

  /**
   * Suggest questionnaire types for vendors based on the DMA result.
   * Called after DMA is completed to help the user decide which questionnaire to send.
   *
   * Logic:
   *   - E1 material → climate_specific for vendors with high Scope 3
   *   - Multiple E/S/G topics material → full_due_diligence
   *   - Single topic or small vendors → tier1_screening
   *   - isValueChainCapped (VSME) → vsme_basic
   */
  async suggestQuestionnaireTypes(
    organizationId: string,
    reportingYear: number,
  ): Promise<{
    suggestions: Array<{
      vendorId: string;
      vendorName: string;
      suggestedType: string;
      reason: string;
    }>;
    dmaTopics: Record<string, string>;
  }> {
    const dma = await this.getDma(organizationId, reportingYear);

    const topics = (dma?.topics as Record<string, string> | null) ?? {};
    const materialTopics = Object.entries(topics)
      .filter(([, v]) => v === 'material')
      .map(([k]) => k);

    // Flat queries — avoid nested select (Prisma Accelerate loses TypeScript inference)
    const profiles = await db.vendorEsgProfile.findMany({
      where: { vendor: { organizationId } },
      select: {
        id: true,
        vendorId: true,
        isValueChainCapped: true,
        scope3TotalTco2e: true,
      },
    });

    const vendorIds = profiles.map((p) => p.vendorId);
    const vendors = await db.vendor.findMany({
      where: { id: { in: vendorIds } },
      select: { id: true, name: true },
    });
    const vendorNameMap = new Map(vendors.map((v) => [v.id, v.name]));

    const isE1Material = materialTopics.includes('E1');
    const materialCount = materialTopics.length;

    const suggestions = profiles.map((p) => {
      let suggestedType: string;
      let reason: string;

      if (p.isValueChainCapped) {
        suggestedType = 'vsme_basic';
        reason = 'Value chain cap exception applies (VSME Basic Module)';
      } else if (isE1Material && (p.scope3TotalTco2e ?? 0) > 1000) {
        suggestedType = 'climate_specific';
        reason = `E1 (Climate) is material and vendor has significant Scope 3 emissions (${Math.round(p.scope3TotalTco2e ?? 0).toLocaleString()} tCO₂e)`;
      } else if (materialCount >= 3) {
        suggestedType = 'full_due_diligence';
        reason = `${materialCount} ESRS topics are material (${materialTopics.join(', ')}) — full disclosure required`;
      } else if (materialCount >= 1) {
        suggestedType = 'tier1_screening';
        reason = materialCount === 1
          ? `${materialTopics[0]} is material — tier 1 pre-screening to triage`
          : `${materialCount} topics material — start with tier 1 screening`;
      } else {
        suggestedType = 'tier1_screening';
        reason = 'No DMA completed or no material topics — default to tier 1 pre-screening';
      }

      return {
        vendorId: p.vendorId,
        vendorName: vendorNameMap.get(p.vendorId) ?? 'Unknown',
        suggestedType,
        reason,
      };
    });

    return { suggestions, dmaTopics: topics };
  }

  // ─── Regulatory Deadline Tracker ────────────────────────────────────────────

  /**
   * Get or auto-calculate CSRD regulatory deadlines for an organization.
   * If no deadline record exists, determines the wave from the most recent DMA
   * data (employee count, turnover, assets) and creates one.
   */
  async getOrCalculateDeadlines(organizationId: string) {
    // Check for existing deadline record
    const existing = await db.csrdRegulatoryDeadline.findUnique({
      where: { organizationId },
    });

    if (existing) return existing;

    // Auto-determine wave from latest DMA assessment data
    const dma = await db.csrdDmaAssessment.findFirst({
      where: { organizationId },
      orderBy: { reportingYear: 'desc' },
      select: {
        employeeCount: true,
        annualTurnoverEur: true,
        totalAssetsEur: true,
        isInScopeForCsrd: true,
      },
    });

    const wave = this.determineWave(
      dma?.employeeCount ?? null,
      dma?.annualTurnoverEur ?? null,
      dma?.totalAssetsEur ?? null,
    );

    const dates = this.calculateDatesForWave(wave);

    const deadline = await db.csrdRegulatoryDeadline.create({
      data: {
        organizationId,
        wave,
        ...dates,
      },
    });

    return deadline;
  }

  /**
   * Update deadline configuration (manual override of wave, status, etc.).
   * If wave is changed, dates are recalculated.
   */
  async updateDeadlines(organizationId: string, dto: UpdateDeadlinesDto) {
    // Ensure a record exists first
    const existing = await this.getOrCalculateDeadlines(organizationId);

    const updateData: Record<string, unknown> = {};

    // If wave is changed, recalculate all dates
    if (dto.wave && dto.wave !== existing.wave) {
      const dates = this.calculateDatesForWave(dto.wave);
      Object.assign(updateData, {
        wave: dto.wave,
        ...dates,
      });
    }

    if (dto.status !== undefined) updateData.status = dto.status;
    if (dto.assuranceLevel !== undefined) updateData.assuranceLevel = dto.assuranceLevel;
    if (dto.assuranceDeadline !== undefined) updateData.assuranceDeadline = new Date(dto.assuranceDeadline);
    if (dto.notes !== undefined) updateData.notes = dto.notes;

    if (Object.keys(updateData).length === 0) return existing;

    return db.csrdRegulatoryDeadline.update({
      where: { organizationId },
      data: updateData,
    });
  }

  /**
   * Determine which CSRD reporting wave applies based on company characteristics.
   *
   * Wave logic:
   * - wave_1: >500 employees AND already NFRD reporting (large PIEs) -> FY2024
   * - wave_2: 2 of 3: >250 employees, >EUR50M turnover, >EUR25M assets -> FY2025
   * - wave_3: listed SMEs (smaller companies) -> FY2026
   * - wave_4: non-EU companies with >EUR150M EU turnover -> FY2028
   * - omnibus_amended: >1,000 employees + >EUR450M turnover -> FY2027
   *
   * Default: wave_2 (most common for mid-large EU companies)
   */
  private determineWave(
    employeeCount: number | null,
    turnoverEur: number | null,
    assetsEur: number | null,
  ): 'wave_1' | 'wave_2' | 'wave_3' | 'wave_4' | 'omnibus_amended' {
    const employees = employeeCount ?? 0;
    const turnover = turnoverEur ?? 0;
    const assets = assetsEur ?? 0;

    // Omnibus I amendment: >1,000 employees AND >EUR450M turnover
    // This overrides wave_2 for very large companies
    if (employees > 1000 && turnover > 450_000_000) {
      return 'omnibus_amended';
    }

    // Wave 1: >500 employees (large PIEs, already NFRD)
    // Note: we cannot reliably detect "already NFRD" so we use >500 employees
    // as a proxy. Users can override via updateDeadlines.
    if (employees > 500) {
      return 'wave_1';
    }

    // Wave 2: 2 of 3 criteria: >250 employees, >EUR50M turnover, >EUR25M assets
    let wave2Criteria = 0;
    if (employees > 250) wave2Criteria++;
    if (turnover > 50_000_000) wave2Criteria++;
    if (assets > 25_000_000) wave2Criteria++;

    if (wave2Criteria >= 2) {
      return 'wave_2';
    }

    // If some data is provided but doesn't meet wave_2 criteria, assume wave_3 (listed SME)
    if (employees > 0 || turnover > 0 || assets > 0) {
      return 'wave_3';
    }

    // Default: wave_2 (most common starting point)
    return 'wave_2';
  }

  /**
   * Calculate key dates for a given CSRD wave.
   */
  private calculateDatesForWave(wave: string) {
    const waveDates: Record<
      string,
      { firstReportingYear: number; reportDueDate: string; dmaDeadline: string }
    > = {
      wave_1: {
        firstReportingYear: 2024,
        reportDueDate: '2025-04-30',
        dmaDeadline: '2024-12-31',
      },
      wave_2: {
        firstReportingYear: 2025,
        reportDueDate: '2026-04-30',
        dmaDeadline: '2025-12-31',
      },
      wave_3: {
        firstReportingYear: 2026,
        reportDueDate: '2027-04-30',
        dmaDeadline: '2026-12-31',
      },
      wave_4: {
        firstReportingYear: 2028,
        reportDueDate: '2029-04-30',
        dmaDeadline: '2028-12-31',
      },
      omnibus_amended: {
        firstReportingYear: 2027,
        reportDueDate: '2028-04-30',
        dmaDeadline: '2027-06-30',
      },
    };

    const dates = waveDates[wave] ?? waveDates.wave_2;

    // dataCollectionStart = 6 months before dmaDeadline
    const dmaDate = new Date(dates.dmaDeadline);
    const collectionStart = new Date(dmaDate);
    collectionStart.setMonth(collectionStart.getMonth() - 6);

    return {
      firstReportingYear: dates.firstReportingYear,
      reportDueDate: new Date(dates.reportDueDate),
      dmaDeadline: dmaDate,
      dataCollectionStart: collectionStart,
    };
  }

  // ─── XBRL Export (Preview) ──────────────────────────────────────────────────

  /**
   * Generate an XBRL-mapped JSON report from all questionnaire responses
   * for the organization.
   */
  async getXbrlReport(organizationId: string, reportingYear?: number) {
    const year = reportingYear ?? new Date().getFullYear() - 1;

    // Get organization name
    const org = await db.organization.findUnique({
      where: { id: organizationId },
      select: { name: true },
    });

    if (!org) throw new NotFoundException('Organization not found');

    // Get all questionnaire responses for this org's vendors for the reporting year
    const questionnaires = await db.csrdVendorQuestionnaire.findMany({
      where: {
        organizationId,
        reportingYear: year,
      },
      select: {
        id: true,
        responses: {
          select: {
            questionKey: true,
            answerText: true,
            answerNumeric: true,
            answerBoolean: true,
          },
        },
      },
    });

    // Flatten responses with questionnaire context
    const responses = questionnaires.flatMap((q) =>
      q.responses.map((r) => ({
        questionnaireId: q.id,
        questionKey: r.questionKey,
        answerText: r.answerText,
        answerNumeric: r.answerNumeric,
        answerBoolean: r.answerBoolean,
      })),
    );

    return generateXbrlReport({
      organizationId,
      organizationName: org.name,
      reportingYear: year,
      responses,
    });
  }

  // ─── Single-Vendor Questionnaire Type Suggestion ──────────────────────────

  /**
   * Suggest which questionnaire type to send to a specific vendor.
   *
   * Decision tree (priority order):
   *   1. isValueChainCapped (SME / <1,000 employees) -> vsme_basic
   *   2. criticality === 'critical'                   -> full_due_diligence
   *   3. scope3TotalTco2e > 1,000 tCO₂e              -> climate_specific
   *   4. default                                      -> tier1_screening
   */
  async suggestQuestionnaireType(
    vendorId: string,
    organizationId: string,
  ): Promise<{ suggestedType: string; reasoning: string }> {
    const vendor = await db.vendor.findFirst({
      where: { id: vendorId, organizationId },
      select: { id: true, name: true, criticality: true },
    });
    if (!vendor) throw new NotFoundException(`Vendor ${vendorId} not found`);

    const esgProfile = await db.vendorEsgProfile.findUnique({
      where: { vendorId },
      select: {
        isValueChainCapped: true,
        scope3TotalTco2e: true,
      },
    });

    // 1. Value chain cap (ESRS VSME / Omnibus Art. 29a)
    if (esgProfile?.isValueChainCapped) {
      return {
        suggestedType: 'vsme_basic',
        reasoning:
          'Vendor is value-chain-capped (SME with <1,000 employees) - only VSME Basic Module questions apply under Omnibus Art. 29a.',
      };
    }

    // 2. Critical vendor -> full due diligence
    if (vendor.criticality === 'critical') {
      return {
        suggestedType: 'full_due_diligence',
        reasoning:
          'Vendor is classified as critical - full ESRS E1/S2/G1 due diligence questionnaire required under CSDDD Art. 8.',
      };
    }

    // 3. High Scope 3 emissions -> climate-specific
    if ((esgProfile?.scope3TotalTco2e ?? 0) > 1000) {
      return {
        suggestedType: 'climate_specific',
        reasoning: `Vendor has significant Scope 3 emissions (${Math.round(esgProfile!.scope3TotalTco2e!).toLocaleString()} tCO2e) - climate-specific questionnaire recommended for ESRS E1-6 disclosure.`,
      };
    }

    // 4. Default
    return {
      suggestedType: 'tier1_screening',
      reasoning:
        'Standard vendor - tier 1 screening questionnaire to assess baseline ESG maturity before deeper engagement.',
    };
  }
}
