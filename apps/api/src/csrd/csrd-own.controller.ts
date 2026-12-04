import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Res,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiSecurity,
  ApiHeader,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { AuthContext, OrganizationId } from '../auth/auth-context.decorator';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import type { AuthContext as AuthContextType } from '../auth/types';
import { EsrsStandard } from '@matproof/db';
import { CsrdOwnService } from './csrd-own.service';
import { CreateDisclosureDto } from './dto/create-disclosure.dto';
import { UpdateDisclosureDto } from './dto/update-disclosure.dto';
import { UpsertGovernanceDto } from './dto/upsert-governance.dto';
import { UpsertGhgDto } from './dto/upsert-ghg.dto';
import { UpsertScope3Dto } from './dto/upsert-scope3.dto';
import { UpsertAssuranceDto } from './dto/upsert-assurance.dto';
import { UpdateAssuranceDto } from './dto/update-assurance.dto';
import { ExportReportDto } from './dto/export-report.dto';
import { AutoPopulateDisclosuresDto } from './dto/auto-populate-disclosures.dto';
import { SeedDisclosuresFromDmaDto } from './dto/seed-disclosures.dto';
import { GenerateNarrativesDto } from './dto/generate-narratives.dto';
import {
  DEFRA_2024_FACTORS,
  getFactorsForCategory,
} from './emission-factors/defra-2024';

@ApiTags('CSRD Own Company')
@Controller({ path: 'csrd/own', version: '1' })
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description: 'Organization ID (required for session auth)',
  required: false,
})
export class CsrdOwnController {
  constructor(private readonly csrdOwnService: CsrdOwnService) {}

  // ─── Disclosures ────────────────────────────────────────────────────────────

  @Get('disclosures')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'List CSRD disclosures for own company',
    description:
      'Returns all CSRD disclosure data points for the organization. Filter by reporting year and/or ESRS standard.',
  })
  @ApiQuery({ name: 'year', description: 'Reporting year filter', required: false, example: 2025 })
  @ApiQuery({ name: 'standard', description: 'ESRS standard filter', required: false, enum: EsrsStandard })
  @ApiResponse({ status: 200, description: 'Disclosures retrieved successfully' })
  async listDisclosures(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Query('year', new ParseIntPipe({ optional: true })) year?: number,
    @Query('standard') standard?: EsrsStandard,
  ) {
    const data = await this.csrdOwnService.getDisclosures(
      organizationId,
      year,
      standard,
    );

    return {
      data,
      count: data.length,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Get('disclosures/progress')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Get disclosure completion progress per ESRS standard',
    description:
      'Returns percentage completion for each ESRS standard for a given reporting year. A disclosure counts as completed when its status is approved or published.',
  })
  @ApiQuery({ name: 'year', description: 'Reporting year', required: true, example: 2025 })
  @ApiResponse({ status: 200, description: 'Progress data retrieved successfully' })
  async getDisclosureProgress(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Query('year', ParseIntPipe) year: number,
  ) {
    const data = await this.csrdOwnService.getDisclosureProgress(
      organizationId,
      year,
    );

    return {
      data,
      year,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Post('disclosures')
  @RequirePermission('finding', 'create')
  @ApiOperation({
    summary: 'Create a new CSRD disclosure',
    description:
      'Creates a new disclosure data point for the organization. Each disclosure maps to a specific ESRS standard and disclosure reference (e.g. E1-1).',
  })
  @ApiResponse({ status: 201, description: 'Disclosure created successfully' })
  async createDisclosure(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Body() dto: CreateDisclosureDto,
  ) {
    const data = await this.csrdOwnService.createDisclosure(
      organizationId,
      dto,
    );

    return {
      data,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Patch('disclosures/:id')
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Update a CSRD disclosure',
    description:
      'Update narrative response, data points, status, XBRL tags, or review notes on an existing disclosure.',
  })
  @ApiParam({ name: 'id', description: 'Disclosure ID (csd_...)' })
  @ApiResponse({ status: 200, description: 'Disclosure updated successfully' })
  async updateDisclosure(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Body() dto: UpdateDisclosureDto,
  ) {
    const data = await this.csrdOwnService.updateDisclosure(
      id,
      organizationId,
      dto,
    );

    return {
      data,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Post('disclosures/seed-from-dma')
  @RequirePermission('finding', 'create')
  @ApiOperation({
    summary: 'Seed disclosure records from DMA materiality assessment',
    description:
      'Creates disclosure stubs for all material ESRS topics based on the Double Materiality Assessment. For each topic marked as "material" in the DMA, creates the full set of required disclosure records (e.g. E1 material -> E1-1 through E1-9). Skips disclosures that already exist.',
  })
  @ApiResponse({ status: 201, description: 'Disclosures seeded successfully' })
  async seedDisclosuresFromDma(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Body() dto: SeedDisclosuresFromDmaDto,
  ) {
    const data = await this.csrdOwnService.seedDisclosuresFromDma(
      organizationId,
      dto.reportingYear,
    );

    return {
      data,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  // ─── Governance ─────────────────────────────────────────────────────────────

  @Get('governance/:year')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Get governance data for a reporting year',
    description:
      'Returns ESRS 2 GOV-1 through GOV-5 governance disclosures for the organization for the given year.',
  })
  @ApiParam({ name: 'year', description: 'Reporting year (2024-2030)', example: 2025 })
  @ApiResponse({ status: 200, description: 'Governance data retrieved successfully' })
  async getGovernance(
    @Param('year', ParseIntPipe) year: number,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const data = await this.csrdOwnService.getGovernance(organizationId, year);

    return {
      data,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Post('governance')
  @RequirePermission('finding', 'create')
  @ApiOperation({
    summary: 'Create or update governance data',
    description:
      'Upserts ESRS 2 GOV-1 through GOV-5 governance disclosures. If a record already exists for the org + year, it is updated.',
  })
  @ApiResponse({ status: 200, description: 'Governance data upserted successfully' })
  async upsertGovernance(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Body() dto: UpsertGovernanceDto,
  ) {
    const data = await this.csrdOwnService.upsertGovernance(
      organizationId,
      dto,
    );

    return {
      data,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  // ─── GHG ────────────────────────────────────────────────────────────────────

  @Get('ghg/:year')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Get GHG emissions data for a reporting year',
    description:
      'Returns own-company Scope 1 & 2 GHG emissions data, reduction targets, and methodology notes for the given year.',
  })
  @ApiParam({ name: 'year', description: 'Reporting year (2024-2030)', example: 2025 })
  @ApiResponse({ status: 200, description: 'GHG data retrieved successfully' })
  async getGhg(
    @Param('year', ParseIntPipe) year: number,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const data = await this.csrdOwnService.getGhg(organizationId, year);

    return {
      data,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Post('ghg')
  @RequirePermission('finding', 'create')
  @ApiOperation({
    summary: 'Create or update GHG emissions data',
    description:
      'Upserts own-company GHG emissions data (Scope 1 & 2). If a record already exists for the org + year, it is updated.',
  })
  @ApiResponse({ status: 200, description: 'GHG data upserted successfully' })
  async upsertGhg(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Body() dto: UpsertGhgDto,
  ) {
    const data = await this.csrdOwnService.upsertGhg(organizationId, dto);

    return {
      data,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  // ─── Scope 3 ──────────────────────────────────────────────────────────────

  @Get('scope3/:year')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'List Scope 3 emissions data for a reporting year',
    description:
      'Returns all own-company Scope 3 category records for the given reporting year, ordered by category.',
  })
  @ApiParam({ name: 'year', description: 'Reporting year', example: 2025 })
  @ApiResponse({ status: 200, description: 'Scope 3 data retrieved successfully' })
  async getScope3(
    @Param('year', ParseIntPipe) year: number,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const data = await this.csrdOwnService.getScope3(organizationId, year);

    return {
      data,
      count: data.length,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Post('scope3')
  @RequirePermission('finding', 'create')
  @ApiOperation({
    summary: 'Create or update a Scope 3 category record',
    description:
      'Upserts a Scope 3 emissions record by org + year + category. Automatically calculates totalEmissionsTco2e from activityAmount and emissionFactorKgCo2e.',
  })
  @ApiResponse({ status: 200, description: 'Scope 3 record upserted successfully' })
  async upsertScope3(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Body() dto: UpsertScope3Dto,
  ) {
    const data = await this.csrdOwnService.upsertScope3(organizationId, dto);

    return {
      data,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Delete('scope3/:id')
  @RequirePermission('finding', 'delete')
  @ApiOperation({
    summary: 'Delete a Scope 3 category record',
    description: 'Permanently removes a Scope 3 record by ID.',
  })
  @ApiParam({ name: 'id', description: 'Scope 3 record ID (cos_...)' })
  @ApiResponse({ status: 200, description: 'Scope 3 record deleted successfully' })
  async deleteScope3(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const data = await this.csrdOwnService.deleteScope3(id, organizationId);

    return {
      data,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Get('scope3/:year/summary')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Get Scope 3 emissions summary for a reporting year',
    description:
      'Aggregated view: total emissions, count by category, count by data quality, and material categories.',
  })
  @ApiParam({ name: 'year', description: 'Reporting year', example: 2025 })
  @ApiResponse({ status: 200, description: 'Scope 3 summary retrieved successfully' })
  async getScope3Summary(
    @Param('year', ParseIntPipe) year: number,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const data = await this.csrdOwnService.getScope3Summary(
      organizationId,
      year,
    );

    return {
      data,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  // ─── Assurance ─────────────────────────────────────────────────────────────

  @Get('assurance/:year')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Get assurance engagement for a reporting year',
    description:
      'Returns the CSRD assurance engagement details for the given year, including provider, level, status, and findings.',
  })
  @ApiParam({ name: 'year', description: 'Reporting year', example: 2025 })
  @ApiResponse({ status: 200, description: 'Assurance data retrieved successfully' })
  async getAssurance(
    @Param('year', ParseIntPipe) year: number,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const data = await this.csrdOwnService.getAssurance(organizationId, year);

    return {
      data,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Post('assurance')
  @RequirePermission('finding', 'create')
  @ApiOperation({
    summary: 'Create or update an assurance engagement',
    description:
      'Upserts an assurance engagement by org + year. Sets provider, level, scope, and notes.',
  })
  @ApiResponse({ status: 200, description: 'Assurance engagement upserted successfully' })
  async upsertAssurance(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Body() dto: UpsertAssuranceDto,
  ) {
    const data = await this.csrdOwnService.upsertAssurance(
      organizationId,
      dto,
    );

    return {
      data,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Patch('assurance/:id')
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Update assurance engagement status and details',
    description:
      'Update the status, findings, dates, certificate, or notes on an existing assurance engagement.',
  })
  @ApiParam({ name: 'id', description: 'Assurance engagement ID (cae_...)' })
  @ApiResponse({ status: 200, description: 'Assurance engagement updated successfully' })
  async updateAssurance(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Body() dto: UpdateAssuranceDto,
  ) {
    const data = await this.csrdOwnService.updateAssurance(
      id,
      organizationId,
      dto,
    );

    return {
      data,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  // ─── Auto-Populate Disclosures ──────────────────────────────────────────────

  @Post('disclosures/auto-populate')
  @RequirePermission('finding', 'create')
  @ApiOperation({
    summary: 'Auto-populate disclosures from source data',
    description:
      'Populates CSRD disclosure data points from GHG, Scope 3, and Governance source records. Maps E1-4 (targets), E1-5 (energy), E1-6 (emissions), GOV-1 through GOV-5, SBM-2, and G1-1. Only updates disclosures in not_started or draft status to avoid overwriting user edits.',
  })
  @ApiResponse({ status: 200, description: 'Disclosures auto-populated successfully' })
  async autoPopulateDisclosures(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Body() dto: AutoPopulateDisclosuresDto,
  ) {
    const data = await this.csrdOwnService.autoPopulateDisclosures(
      organizationId,
      dto.reportingYear,
    );

    return {
      data,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  // ─── XBRL Export ───────────────────────────────────────────────────────────

  @Get('xbrl/:year')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Generate XBRL-mapped report from own-company data',
    description:
      'Builds an XBRL JSON-LD report mapping own-company GHG, governance, Scope 3, and disclosure data to ESRS taxonomy tags.',
  })
  @ApiParam({ name: 'year', description: 'Reporting year', example: 2025 })
  @ApiResponse({ status: 200, description: 'XBRL report generated successfully' })
  async generateOwnXbrl(
    @Param('year', ParseIntPipe) year: number,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const data = await this.csrdOwnService.generateOwnXbrl(
      organizationId,
      year,
    );

    return {
      data,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  // ─── Report Export ─────────────────────────────────────────────────────────

  @Post('export-report')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Export CSRD report as PDF or Excel',
    description:
      'Generates a downloadable PDF or Excel report with all own-company CSRD data for the given year.',
  })
  @ApiResponse({ status: 200, description: 'Report generated and returned as file download' })
  async exportReport(
    @OrganizationId() organizationId: string,
    @Body() dto: ExportReportDto,
    @Res() res: Response,
  ) {
    const { buffer, contentType, filename } =
      await this.csrdOwnService.exportReport(
        organizationId,
        dto.reportingYear,
        dto.format,
      );

    res.set({
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  // ─── AI Narrative Generation ────────────────────────────────────────────────

  @Post('report/generate-narratives')
  @RequirePermission('finding', 'create')
  @ApiOperation({
    summary: 'Generate AI narrative sections for CSRD report',
    description:
      'Uses AI to generate professional 2-3 paragraph narrative summaries for each material ESRS topic that has collected disclosure data. Narratives follow ESRS standards and reference specific data points.',
  })
  @ApiResponse({
    status: 200,
    description: 'Narratives generated successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'No material topics with sufficient data found',
  })
  async generateReportNarratives(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Body() dto: GenerateNarrativesDto,
  ) {
    const data = await this.csrdOwnService.generateReportNarratives(
      organizationId,
      dto.reportingYear,
    );

    return {
      data,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  // ─── Emission Factor Library ──────────────────────────────────────────────

  @Get('emission-factors')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Look up DEFRA 2024 emission factors',
    description:
      'Returns UK DEFRA 2024 emission conversion factors for Scope 3 categories. Filter by category to get factors for a specific Scope 3 category, or omit to get all factors grouped by category.',
  })
  @ApiQuery({
    name: 'category',
    description: 'Scope 3 category key (e.g. cat_6_business_travel)',
    required: false,
    example: 'cat_6_business_travel',
  })
  @ApiResponse({ status: 200, description: 'Emission factors retrieved successfully' })
  getEmissionFactors(
    @Query('category') category?: string,
  ) {
    if (category) {
      const factors = getFactorsForCategory(category);
      return {
        data: factors ?? [],
        category,
        count: factors?.length ?? 0,
        source: 'UK DEFRA 2024',
      };
    }

    // Return all grouped by category
    const allFactors = DEFRA_2024_FACTORS;
    const totalCount = Object.values(allFactors).reduce(
      (sum, arr) => sum + arr.length,
      0,
    );

    return {
      data: allFactors,
      categories: Object.keys(allFactors),
      totalCount,
      source: 'UK DEFRA 2024',
    };
  }

  // ─── Readiness Check ──────────────────────────────────────────────────────

  @Get('readiness-check')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Get CSRD reporting readiness check',
    description:
      'Validates completeness of CSRD reporting data. Checks DMA material topics against completed disclosures, and identifies missing data points and blockers. Returns overall readiness percentage.',
  })
  @ApiQuery({ name: 'year', description: 'Reporting year', required: true, example: 2025 })
  @ApiResponse({ status: 200, description: 'Readiness check completed successfully' })
  async getReadinessCheck(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Query('year', ParseIntPipe) year: number,
  ) {
    const data = await this.csrdOwnService.getReadinessCheck(
      organizationId,
      year,
    );

    return {
      data,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }
}
