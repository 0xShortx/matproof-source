import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Param,
  Body,
  Query,
  UseGuards,
  ParseIntPipe,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiSecurity,
  ApiHeader,
} from '@nestjs/swagger';
import { AuthContext, OrganizationId } from '../auth/auth-context.decorator';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import type { AuthContext as AuthContextType } from '../auth/types';
import { CsrdService } from './csrd.service';
import { UpsertEsgProfileDto } from './dto/upsert-esg-profile.dto';
import { UpsertDmaDto } from './dto/upsert-dma.dto';
import { CreateCsrdQuestionnaireDto } from './dto/create-questionnaire.dto';
import { UpdateDeadlinesDto } from './dto/update-deadlines.dto';

@ApiTags('CSRD Supply Chain')
@Controller({ path: 'csrd', version: '1' })
@UseGuards(HybridAuthGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description: 'Organization ID (required for session auth)',
  required: false,
})
export class CsrdController {
  constructor(private readonly csrdService: CsrdService) {}

  // ─── ESG Profile ────────────────────────────────────────────────────────────

  @Get('vendors/:vendorId/esg-profile')
  @ApiOperation({
    summary: 'Get or create ESG profile for a vendor',
    description:
      'Returns existing ESG profile or creates a fresh one. Includes Scope 3 inventory and recent questionnaires.',
  })
  @ApiParam({ name: 'vendorId', description: 'Vendor ID (vnd_...)' })
  async getEsgProfile(
    @Param('vendorId') vendorId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.csrdService.getOrCreateEsgProfile(vendorId, organizationId);
  }

  @Patch('vendors/:vendorId/esg-profile')
  @ApiOperation({
    summary: 'Update ESG profile fields',
    description:
      'Update manual ESG fields: employee count, value chain cap, due diligence status, etc.',
  })
  @ApiParam({ name: 'vendorId', description: 'Vendor ID (vnd_...)' })
  async updateEsgProfile(
    @Param('vendorId') vendorId: string,
    @OrganizationId() organizationId: string,
    @Body() dto: UpsertEsgProfileDto,
  ) {
    return this.csrdService.updateEsgProfile(vendorId, organizationId, dto);
  }

  // ─── Vendor Country (triggers country risk re-scoring) ───────────────────────

  @Put('vendors/:vendorId/country')
  @ApiOperation({
    summary: 'Set vendor operating country and trigger country risk scoring',
    description:
      'Updates providerCountry on the Vendor record and immediately queues a country risk score recalculation (TI CPI + OECD CRC + ILOSTAT). Required for ESRS S2-4.',
  })
  @ApiParam({ name: 'vendorId', description: 'Vendor ID (vnd_...)' })
  async setVendorCountry(
    @Param('vendorId') vendorId: string,
    @OrganizationId() organizationId: string,
    @Body('countryCode') countryCode: string,
  ) {
    return this.csrdService.setVendorCountry(vendorId, organizationId, countryCode);
  }

  // ─── Sanctions Screening ─────────────────────────────────────────────────────

  @Post('vendors/:vendorId/sanctions/screen')
  @ApiOperation({
    summary: 'Run sanctions screening for a vendor',
    description:
      'Screens vendor name and LEI against OpenSanctions (EU FSF + UN SC + OFAC + UKSL + 40+ lists). Records result in ESG monitoring log. Required by CSDDD Art. 7.',
  })
  @ApiParam({ name: 'vendorId', description: 'Vendor ID (vnd_...)' })
  @ApiResponse({ status: 200, description: 'Screening result with match status' })
  async screenSanctions(
    @Param('vendorId') vendorId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.csrdService.screenVendorSanctions(vendorId, organizationId);
  }

  // ─── GLEIF LEI Verification ──────────────────────────────────────────────────

  @Post('vendors/:vendorId/lei/verify')
  @ApiOperation({
    summary: 'Verify vendor LEI code against GLEIF registry',
    description:
      'Verifies the vendor LEI code (from vendor.leiCode) against GLEIF. Returns ownership chain data. Free API, no auth required.',
  })
  @ApiParam({ name: 'vendorId', description: 'Vendor ID (vnd_...)' })
  @ApiResponse({ status: 200, description: 'LEI verification result' })
  async verifyLei(
    @Param('vendorId') vendorId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.csrdService.verifyLei(vendorId, organizationId);
  }

  // ─── Double Materiality Assessment ───────────────────────────────────────────

  @Get('dma/:reportingYear')
  @ApiOperation({
    summary: 'Get DMA assessment for a reporting year',
    description:
      'Returns the Double Materiality Assessment for the organization for the given year (ESRS 1 §§43-99).',
  })
  @ApiParam({ name: 'reportingYear', description: 'Reporting year (2024-2030)', example: 2025 })
  async getDma(
    @Param('reportingYear', ParseIntPipe) reportingYear: number,
    @OrganizationId() organizationId: string,
  ) {
    return this.csrdService.getDma(organizationId, reportingYear);
  }

  @Post('dma')
  @ApiOperation({
    summary: 'Create or update DMA assessment',
    description:
      'Upserts the Double Materiality Assessment for the organization for the given reporting year. Determines which ESRS topics are material.',
  })
  async upsertDma(
    @OrganizationId() organizationId: string,
    @Body() dto: UpsertDmaDto,
  ) {
    return this.csrdService.upsertDma(organizationId, dto);
  }

  // ─── Single-Vendor Questionnaire Type Suggestion ─────────────────────────────

  @Get('questionnaire/suggest-type/:vendorId')
  @ApiOperation({
    summary: 'Suggest questionnaire type for a specific vendor',
    description:
      'Returns a suggested questionnaire type based on vendor criticality, ESG profile (value chain cap, Scope 3 emissions). Uses a rule-based decision tree (not AI).',
  })
  @ApiParam({ name: 'vendorId', description: 'Vendor ID (vnd_...)' })
  @ApiResponse({ status: 200, description: 'Suggested questionnaire type with reasoning' })
  async suggestQuestionnaireType(
    @Param('vendorId') vendorId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.csrdService.suggestQuestionnaireType(vendorId, organizationId);
  }

  // ─── Questionnaires ───────────────────────────────────────────────────────────

  @Get('vendors/:vendorId/questionnaires')
  @ApiOperation({
    summary: 'List ESG questionnaires for a vendor',
  })
  @ApiParam({ name: 'vendorId', description: 'Vendor ID (vnd_...)' })
  async getQuestionnaires(
    @Param('vendorId') vendorId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.csrdService.getQuestionnaires(vendorId, organizationId);
  }

  @Post('questionnaires')
  @ApiOperation({
    summary: 'Create a new ESG questionnaire for a vendor',
    description:
      'Creates a questionnaire from one of the available template types: Tier 1 Screening, Full Due Diligence, VSME Basic, Climate-Specific, Communities & Consumers, General Disclosures, or Own Operations Environment.',
  })
  async createQuestionnaire(
    @OrganizationId() organizationId: string,
    @Body() dto: CreateCsrdQuestionnaireDto,
  ) {
    return this.csrdService.createQuestionnaire(organizationId, dto);
  }

  // ─── Questionnaire Templates ─────────────────────────────────────────────────

  @Get('questionnaire-templates')
  @ApiOperation({
    summary: 'List all available questionnaire templates',
    description:
      'Returns metadata and full question list for all available template types.',
  })
  getTemplates() {
    return this.csrdService.getTemplates();
  }

  @Get('questionnaire-templates/:type')
  @ApiOperation({
    summary: 'Get a specific questionnaire template',
    description:
      'Returns the full question list for a template. Use this to render the questionnaire form.',
  })
  @ApiParam({
    name: 'type',
    description: 'Template type',
    enum: ['tier1_screening', 'vsme_basic', 'full_due_diligence', 'climate_specific', 'communities_consumers', 'general_disclosures', 'own_operations_environment'],
  })
  getTemplate(@Param('type') type: string) {
    return this.csrdService.getTemplate(
      type as 'tier1_screening' | 'vsme_basic' | 'full_due_diligence' | 'climate_specific' | 'communities_consumers' | 'general_disclosures' | 'own_operations_environment',
    );
  }

  // ─── Org-Level CSRD Report ───────────────────────────────────────────────────

  @Get('report')
  @ApiOperation({
    summary: 'Org-level CSRD supply chain compliance report',
    description:
      'Returns aggregated CSRD metrics across all vendors: ESG coverage, questionnaire status, Scope 3 inventory totals, and sanctions overview.',
  })
  @ApiQuery({ name: 'year', description: 'Reporting year filter', required: false, example: 2024 })
  async getReport(
    @OrganizationId() organizationId: string,
    @Query('year', new ParseIntPipe({ optional: true })) year?: number,
  ) {
    return this.csrdService.getCsrdReport(organizationId, year);
  }

  @Get('report/export')
  @ApiOperation({
    summary: 'Export CSRD supply chain report as Excel (.xlsx)',
    description:
      'Downloads an Excel workbook with 4 worksheets: Summary KPIs, Vendor ESG data, Scope 3 by category, and Questionnaire status breakdown.',
  })
  @ApiQuery({ name: 'year', description: 'Reporting year filter', required: false, example: 2024 })
  async exportReport(
    @OrganizationId() organizationId: string,
    @Query('year', new ParseIntPipe({ optional: true })) year: number | undefined,
    @Res() res: Response,
  ) {
    const buffer = await this.csrdService.exportCsrdReport(organizationId, year);
    const reportingYear = year ?? new Date().getFullYear() - 1;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="csrd-report-${reportingYear}.xlsx"`);
    res.send(buffer);
  }

  @Get('dma/:reportingYear/suggest-questionnaires')
  @ApiOperation({
    summary: 'Suggest questionnaire types based on DMA materiality result',
    description:
      'Returns a suggested questionnaire type per vendor, derived from which ESRS topics were marked material in the DMA.',
  })
  @ApiParam({ name: 'reportingYear', description: 'Reporting year (2024-2030)', example: 2025 })
  async suggestQuestionnaireTypes(
    @Param('reportingYear', ParseIntPipe) reportingYear: number,
    @OrganizationId() organizationId: string,
  ) {
    return this.csrdService.suggestQuestionnaireTypes(organizationId, reportingYear);
  }

  // ─── Regulatory Deadline Tracker ─────────────────────────────────────────────

  @Get('deadlines')
  @ApiOperation({
    summary: 'Get or auto-calculate CSRD regulatory deadlines for the organization',
    description:
      'Returns existing deadline configuration, or auto-determines the CSRD reporting wave based on DMA data (employee count, turnover, assets) and calculates key dates.',
  })
  async getDeadlines(@OrganizationId() organizationId: string) {
    return this.csrdService.getOrCalculateDeadlines(organizationId);
  }

  @Post('deadlines')
  @ApiOperation({
    summary: 'Update CSRD regulatory deadline configuration',
    description:
      'Override auto-calculated wave, status, assurance level, or notes. Re-calculates dates if wave is changed.',
  })
  async updateDeadlines(
    @OrganizationId() organizationId: string,
    @Body() dto: UpdateDeadlinesDto,
  ) {
    return this.csrdService.updateDeadlines(organizationId, dto);
  }

  // ─── XBRL Export (Preview) ─────────────────────────────────────────────────

  @Get('report/xbrl')
  @ApiOperation({
    summary: 'Export CSRD data as XBRL-mapped JSON (preview)',
    description:
      'Returns questionnaire response data mapped to ESRS XBRL taxonomy tags. Preview/foundation for full iXBRL filing support.',
  })
  @ApiQuery({ name: 'year', description: 'Reporting year filter', required: false, example: 2025 })
  async getXbrlReport(
    @OrganizationId() organizationId: string,
    @Query('year', new ParseIntPipe({ optional: true })) year?: number,
  ) {
    return this.csrdService.getXbrlReport(organizationId, year);
  }

  // ─── Monitoring Logs ──────────────────────────────────────────────────────────

  @Get('vendors/:vendorId/monitoring-logs')
  @ApiOperation({
    summary: 'Get ESG monitoring audit trail for a vendor',
    description:
      'Returns immutable audit log of all ESG events: sanctions checks, LEI verifications, data enrichments, questionnaire events. Required for ISSA 5000 assurance.',
  })
  @ApiParam({ name: 'vendorId', description: 'Vendor ID (vnd_...)' })
  @ApiQuery({ name: 'limit', description: 'Max events to return', required: false, example: 50 })
  async getMonitoringLogs(
    @Param('vendorId') vendorId: string,
    @OrganizationId() organizationId: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.csrdService.getMonitoringLogs(vendorId, organizationId, limit ?? 50);
  }
}
