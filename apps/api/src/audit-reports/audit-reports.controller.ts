import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Res,
  UseGuards,
  UsePipes,
  ValidationPipe,
  BadRequestException,
} from '@nestjs/common';
import { ApiOperation, ApiTags, ApiHeader, ApiSecurity, ApiBody, ApiProduces } from '@nestjs/swagger';
import { db } from '@matproof/db';
import type { Response } from 'express';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import { RequireRoles } from '../auth/role-validator.guard';
import { AuthContext } from '../auth/auth-context.decorator';
import type { AuthContext as AuthContextType } from '../auth/types';
import { AuditReportsService } from './audit-reports.service';
import { CreateAuditReportDto } from './dto/create-audit-report.dto';
import { UpdateAuditReportDto } from './dto/update-audit-report.dto';
import { generateAuditReportPDF } from './audit-report-pdf-generator';

@ApiTags('Audit Reports')
@Controller({ path: 'audit-reports', version: '1' })
// Single @UseGuards with HybridAuthGuard FIRST so it sets userRoles
// before RequireRoles checks them. Two separate @UseGuards decorators
// make NestJS append metadata, which puts the second guard array after
// the first in the final list — but evaluation goes bottom-up, so
// RequireRoles ends up running BEFORE the auth guard. That made even
// authenticated requests fail with "Role-based authorization requires
// user authentication (JWT token)" because userRoles wasn't set yet.
@UseGuards(HybridAuthGuard, PermissionGuard, RequireRoles('auditor', 'admin', 'owner'))
@ApiSecurity('apikey')
@ApiHeader({ name: 'X-Organization-Id', required: false })
export class AuditReportsController {
  constructor(private readonly service: AuditReportsService) {}

  @Get()
  @RequirePermission('audit', 'read')
  @ApiOperation({ summary: 'List audit reports' })
  async list(@AuthContext() ctx: AuthContextType) {
    return this.service.findAll(ctx.organizationId);
  }

  @Get(':id')
  @RequirePermission('audit', 'read')
  @ApiOperation({ summary: 'Get audit report by ID' })
  async getById(@Param('id') id: string, @AuthContext() ctx: AuthContextType) {
    return this.service.findById(ctx.organizationId, id);
  }

  @Post()
  @RequirePermission('audit', 'create')
  @ApiOperation({ summary: 'Create audit report' })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  async create(@Body() dto: CreateAuditReportDto, @AuthContext() ctx: AuthContextType) {
    const member = await this.getMember(ctx);
    return this.service.create(ctx.organizationId, member.id, dto);
  }

  @Patch(':id')
  @RequirePermission('audit', 'update')
  @ApiOperation({ summary: 'Update audit report' })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAuditReportDto,
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.update(ctx.organizationId, id, dto);
  }

  @Patch(':id/approve')
  @RequirePermission('audit', 'update')
  @ApiOperation({ summary: 'Approve audit report' })
  async approve(@Param('id') id: string, @AuthContext() ctx: AuthContextType) {
    const member = await this.getMember(ctx);
    return this.service.approve(ctx.organizationId, id, member.id);
  }

  @Post(':id/generate')
  @RequirePermission('audit', 'create')
  @ApiOperation({ summary: 'Auto-generate report sections' })
  async generate(@Param('id') id: string, @AuthContext() ctx: AuthContextType) {
    return this.service.generate(ctx.organizationId, id);
  }

  @Post(':id/findings')
  @RequirePermission('audit', 'create')
  @ApiOperation({ summary: 'Link finding to report' })
  @ApiBody({
    schema: {
      properties: {
        findingId: { type: 'string' },
        order: { type: 'number' },
      },
      required: ['findingId'],
    },
  })
  async linkFinding(
    @Param('id') id: string,
    @Body() body: { findingId: string; order?: number },
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.linkFinding(ctx.organizationId, id, body.findingId, body.order);
  }

  @Delete(':id/findings/:findingId')
  @RequirePermission('audit', 'delete')
  @ApiOperation({ summary: 'Unlink finding from report' })
  async unlinkFinding(
    @Param('id') id: string,
    @Param('findingId') findingId: string,
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.unlinkFinding(ctx.organizationId, id, findingId);
  }

  @Patch(':id/findings/order')
  @RequirePermission('audit', 'update')
  @ApiOperation({ summary: 'Update findings order in report' })
  async updateFindingsOrder(
    @Param('id') id: string,
    @Body() body: { findings: { findingId: string; order: number; includeInReport?: boolean; reportNote?: string }[] },
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.updateFindingOrder(ctx.organizationId, id, body.findings);
  }

  @Post(':id/export-pdf')
  @RequirePermission('audit', 'create')
  @ApiOperation({ summary: 'Export audit report as PDF' })
  @ApiProduces('application/pdf')
  async exportPdf(
    @Param('id') id: string,
    @AuthContext() ctx: AuthContextType,
    @Res() res: Response,
  ) {
    const report = await this.service.findById(ctx.organizationId, id);
    const org = await db.organization.findUnique({
      where: { id: ctx.organizationId },
      select: { name: true },
    });

    // Build DORA-specific data when report type is dora
    let doraData = {};
    if (report.type === 'dora') {
      doraData = await this.service.buildDoraReportData(ctx.organizationId);
    }

    const pdfBuffer = generateAuditReportPDF({
      ...report,
      organization: org ? { name: org.name } : undefined,
      reportFindings: report.reportFindings.map((rf: any) => ({
        ...rf,
        finding: rf.finding
          ? { ...rf.finding, title: rf.finding.content?.substring(0, 100) }
          : undefined,
      })),
      ...doraData,
    }, ctx.locale as 'en' | 'de');

    const filename = `audit-report-${report.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50)}.pdf`;

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': pdfBuffer.length,
    });
    res.end(pdfBuffer);
  }

  @Delete(':id')
  @RequirePermission('audit', 'delete')
  @ApiOperation({ summary: 'Delete audit report' })
  async delete(@Param('id') id: string, @AuthContext() ctx: AuthContextType) {
    return this.service.delete(ctx.organizationId, id);
  }

  private async getMember(ctx: AuthContextType) {
    if (!ctx.userId) throw new BadRequestException('User ID is required');
    const member = await db.member.findFirst({
      where: { userId: ctx.userId, organizationId: ctx.organizationId, deactivated: false },
    });
    if (!member) throw new BadRequestException('Not a member of this organization');
    return member;
  }
}
