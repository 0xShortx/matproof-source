import {
  Controller,
  Get,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags, ApiHeader, ApiSecurity, ApiQuery } from '@nestjs/swagger';
import type { Response } from 'express';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import { RequireRoles } from '../auth/role-validator.guard';
import { AuthContext } from '../auth/auth-context.decorator';
import type { AuthContext as AuthContextType } from '../auth/types';
import { AuditTrailService } from './audit-trail.service';

@ApiTags('Audit Trail')
@Controller({ path: 'audit-trail', version: '1' })
// See AuditReportsController for the rationale on combining these.
@UseGuards(HybridAuthGuard, PermissionGuard, RequireRoles('auditor', 'admin', 'owner'))
@ApiSecurity('apikey')
@ApiHeader({ name: 'X-Organization-Id', required: false })
export class AuditTrailController {
  constructor(private readonly service: AuditTrailService) {}

  @Get()
  @RequirePermission('audit', 'read')
  @ApiOperation({ summary: 'Query audit trail with filters and pagination' })
  @ApiQuery({ name: 'entityType', required: false })
  @ApiQuery({ name: 'entityId', required: false })
  @ApiQuery({ name: 'userId', required: false })
  @ApiQuery({ name: 'dateFrom', required: false })
  @ApiQuery({ name: 'dateTo', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'perPage', required: false })
  async query(
    @Query('entityType') entityType: string | undefined,
    @Query('entityId') entityId: string | undefined,
    @Query('userId') userId: string | undefined,
    @Query('dateFrom') dateFrom: string | undefined,
    @Query('dateTo') dateTo: string | undefined,
    @Query('page') page: string | undefined,
    @Query('perPage') perPage: string | undefined,
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.query({
      organizationId: ctx.organizationId,
      entityType,
      entityId,
      userId,
      dateFrom,
      dateTo,
      page: page ? parseInt(page, 10) : undefined,
      perPage: perPage ? parseInt(perPage, 10) : undefined,
    });
  }

  @Get('export')
  @RequirePermission('audit', 'read')
  @ApiOperation({ summary: 'Export audit trail as CSV or JSON' })
  @ApiQuery({ name: 'format', required: false, enum: ['json', 'csv'] })
  @ApiQuery({ name: 'dateFrom', required: false })
  @ApiQuery({ name: 'dateTo', required: false })
  async export(
    @Query('format') format: string | undefined,
    @Query('dateFrom') dateFrom: string | undefined,
    @Query('dateTo') dateTo: string | undefined,
    @AuthContext() ctx: AuthContextType,
    @Res({ passthrough: true }) res: Response,
  ) {
    const exportFormat = format === 'csv' ? 'csv' : 'json';
    const result = await this.service.export(ctx.organizationId, exportFormat, dateFrom, dateTo);

    if (exportFormat === 'csv') {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=audit-trail.csv');
      return result;
    }

    return result;
  }

  @Get('stats')
  @RequirePermission('audit', 'read')
  @ApiOperation({ summary: 'Get audit trail activity statistics' })
  async stats(@AuthContext() ctx: AuthContextType) {
    return this.service.getStats(ctx.organizationId);
  }

  @Get('verify')
  @RequirePermission('audit', 'read')
  @ApiOperation({ summary: 'Verify the integrity of the audit-log hash chain' })
  async verify(@AuthContext() ctx: AuthContextType) {
    return { data: await this.service.verifyChain(ctx.organizationId) };
  }
}
