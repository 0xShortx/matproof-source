import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags, ApiHeader, ApiSecurity } from '@nestjs/swagger';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import { RequireRoles } from '../auth/role-validator.guard';
import { AuthContext } from '../auth/auth-context.decorator';
import type { AuthContext as AuthContextType } from '../auth/types';
import { AuditDashboardService } from './audit-dashboard.service';

@ApiTags('Audit Dashboard')
@Controller({ path: 'audit-dashboard', version: '1' })
// See AuditReportsController for the rationale on combining these.
@UseGuards(HybridAuthGuard, PermissionGuard, RequireRoles('auditor', 'admin', 'owner'))
@ApiSecurity('apikey')
@ApiHeader({ name: 'X-Organization-Id', required: false })
export class AuditDashboardController {
  constructor(private readonly service: AuditDashboardService) {}

  @Get('overview')
  @RequirePermission('audit', 'read')
  @ApiOperation({ summary: 'Get audit dashboard overview' })
  async getOverview(@AuthContext() ctx: AuthContextType) {
    return this.service.getOverview(ctx.organizationId);
  }

  @Get('readiness')
  @RequirePermission('audit', 'read')
  @ApiOperation({ summary: 'Get audit readiness score and gap analysis' })
  async getReadiness(@AuthContext() ctx: AuthContextType) {
    return this.service.getReadiness(ctx.organizationId);
  }

  @Get('readiness/:frameworkInstanceId')
  @RequirePermission('audit', 'read')
  @ApiOperation({
    summary: 'Get per-framework audit readiness and gap analysis',
  })
  @ApiParam({ name: 'frameworkInstanceId', required: true })
  async getReadinessByFramework(
    @AuthContext() ctx: AuthContextType,
    @Param('frameworkInstanceId') frameworkInstanceId: string,
  ) {
    return this.service.getReadinessByFramework(
      ctx.organizationId,
      frameworkInstanceId,
    );
  }
}
