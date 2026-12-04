import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  UsePipes,
  ValidationPipe,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiHeader,
  ApiSecurity,
  ApiBody,
} from '@nestjs/swagger';
import { db } from '@matproof/db';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import { RequireRoles } from '../auth/role-validator.guard';
import { AuthContext } from '../auth/auth-context.decorator';
import type { AuthContext as AuthContextType } from '../auth/types';
import { AuditProgramsService } from './audit-programs.service';
import { CreateAuditProgramDto } from './dto/create-audit-program.dto';
import { UpdateAuditProgramDto } from './dto/update-audit-program.dto';
import { CreateAuditPlanDto } from './dto/create-audit-plan.dto';
import { UpdateAuditPlanDto } from './dto/update-audit-plan.dto';
import { CreateWorkpaperDto } from './dto/create-workpaper.dto';
import { UpdateWorkpaperDto } from './dto/update-workpaper.dto';

@ApiTags('Audit Programs')
@Controller({ path: 'audit-programs', version: '1' })
// See AuditReportsController for the rationale on combining these.
@UseGuards(HybridAuthGuard, PermissionGuard, RequireRoles('auditor', 'admin', 'owner'))
@ApiSecurity('apikey')
@ApiHeader({ name: 'X-Organization-Id', required: false })
export class AuditProgramsController {
  constructor(private readonly service: AuditProgramsService) {}

  // ==================== Programs ====================

  @Get()
  @RequirePermission('audit', 'read')
  @ApiOperation({ summary: 'List audit programs' })
  async listPrograms(@AuthContext() ctx: AuthContextType) {
    return this.service.findPrograms(ctx.organizationId);
  }

  @Get(':programId')
  @RequirePermission('audit', 'read')
  @ApiOperation({ summary: 'Get audit program by ID' })
  async getProgram(
    @Param('programId') programId: string,
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.findProgramById(ctx.organizationId, programId);
  }

  @Post()
  @RequirePermission('audit', 'create')
  @ApiOperation({ summary: 'Create audit program' })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  async createProgram(
    @Body() dto: CreateAuditProgramDto,
    @AuthContext() ctx: AuthContextType,
  ) {
    const member = await this.getMember(ctx);
    return this.service.createProgram(ctx.organizationId, member.id, dto);
  }

  @Patch(':programId')
  @RequirePermission('audit', 'update')
  @ApiOperation({ summary: 'Update audit program' })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  async updateProgram(
    @Param('programId') programId: string,
    @Body() dto: UpdateAuditProgramDto,
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.updateProgram(ctx.organizationId, programId, dto);
  }

  @Delete(':programId')
  @RequirePermission('audit', 'delete')
  @ApiOperation({ summary: 'Delete audit program' })
  async deleteProgram(
    @Param('programId') programId: string,
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.deleteProgram(ctx.organizationId, programId);
  }

  // ==================== Plans ====================

  @Get(':programId/plans')
  @RequirePermission('audit', 'read')
  @ApiOperation({ summary: 'List audit plans for program' })
  async listPlans(
    @Param('programId') programId: string,
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.findPlans(ctx.organizationId, programId);
  }

  @Post(':programId/plans')
  @RequirePermission('audit', 'create')
  @ApiOperation({ summary: 'Create audit plan' })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  async createPlan(
    @Param('programId') programId: string,
    @Body() dto: CreateAuditPlanDto,
    @AuthContext() ctx: AuthContextType,
  ) {
    const member = await this.getMember(ctx);
    return this.service.createPlan(ctx.organizationId, programId, member.id, dto);
  }

  @Get('plans/:planId')
  @RequirePermission('audit', 'read')
  @ApiOperation({ summary: 'Get audit plan by ID' })
  async getPlan(
    @Param('planId') planId: string,
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.findPlanById(ctx.organizationId, planId);
  }

  @Patch('plans/:planId')
  @RequirePermission('audit', 'update')
  @ApiOperation({ summary: 'Update audit plan' })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  async updatePlan(
    @Param('planId') planId: string,
    @Body() dto: UpdateAuditPlanDto,
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.updatePlan(ctx.organizationId, planId, dto);
  }

  @Delete('plans/:planId')
  @RequirePermission('audit', 'delete')
  @ApiOperation({ summary: 'Delete audit plan' })
  async deletePlan(
    @Param('planId') planId: string,
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.deletePlan(ctx.organizationId, planId);
  }

  @Get('plans/:planId/progress')
  @RequirePermission('audit', 'read')
  @ApiOperation({ summary: 'Get audit plan progress' })
  async getPlanProgress(
    @Param('planId') planId: string,
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.getPlanProgress(ctx.organizationId, planId);
  }

  // ==================== Assignments ====================

  @Post('plans/:planId/assignments')
  @RequirePermission('audit', 'create')
  @ApiOperation({ summary: 'Add auditor assignment to plan' })
  @ApiBody({
    schema: {
      properties: {
        memberId: { type: 'string' },
        role: { type: 'string', enum: ['lead_auditor', 'field_auditor', 'reviewer'] },
        area: { type: 'string' },
        notes: { type: 'string' },
      },
      required: ['memberId', 'role'],
    },
  })
  async addAssignment(
    @Param('planId') planId: string,
    @Body() body: { memberId: string; role: string; area?: string; notes?: string },
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.addAssignment(
      ctx.organizationId,
      planId,
      body.memberId,
      body.role,
      body.area,
      body.notes,
    );
  }

  @Delete('plans/:planId/assignments/:assignmentId')
  @RequirePermission('audit', 'delete')
  @ApiOperation({ summary: 'Remove auditor assignment' })
  async removeAssignment(
    @Param('planId') planId: string,
    @Param('assignmentId') assignmentId: string,
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.removeAssignment(ctx.organizationId, planId, assignmentId);
  }

  // ==================== Plan Findings ====================

  @Post('plans/:planId/findings')
  @RequirePermission('audit', 'create')
  @ApiOperation({ summary: 'Link finding to audit plan' })
  @ApiBody({ schema: { properties: { findingId: { type: 'string' } }, required: ['findingId'] } })
  async linkFinding(
    @Param('planId') planId: string,
    @Body() body: { findingId: string },
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.linkFinding(ctx.organizationId, planId, body.findingId);
  }

  @Delete('plans/:planId/findings/:findingId')
  @RequirePermission('audit', 'delete')
  @ApiOperation({ summary: 'Unlink finding from audit plan' })
  async unlinkFinding(
    @Param('planId') planId: string,
    @Param('findingId') findingId: string,
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.unlinkFinding(ctx.organizationId, planId, findingId);
  }

  // ==================== Workpapers ====================

  @Get('plans/:planId/workpapers')
  @RequirePermission('audit', 'read')
  @ApiOperation({ summary: 'List workpapers for audit plan' })
  async listWorkpapers(
    @Param('planId') planId: string,
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.findWorkpapers(ctx.organizationId, planId);
  }

  @Post('plans/:planId/workpapers')
  @RequirePermission('audit', 'create')
  @ApiOperation({ summary: 'Create workpaper' })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  async createWorkpaper(
    @Param('planId') planId: string,
    @Body() dto: CreateWorkpaperDto,
    @AuthContext() ctx: AuthContextType,
  ) {
    const member = await this.getMember(ctx);
    return this.service.createWorkpaper(ctx.organizationId, planId, member.id, dto);
  }

  @Get('workpapers/:workpaperId')
  @RequirePermission('audit', 'read')
  @ApiOperation({ summary: 'Get workpaper by ID' })
  async getWorkpaper(
    @Param('workpaperId') workpaperId: string,
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.findWorkpaperById(ctx.organizationId, workpaperId);
  }

  @Patch('workpapers/:workpaperId')
  @RequirePermission('audit', 'update')
  @ApiOperation({ summary: 'Update workpaper' })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  async updateWorkpaper(
    @Param('workpaperId') workpaperId: string,
    @Body() dto: UpdateWorkpaperDto,
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.updateWorkpaper(ctx.organizationId, workpaperId, dto);
  }

  @Delete('workpapers/:workpaperId')
  @RequirePermission('audit', 'delete')
  @ApiOperation({ summary: 'Delete workpaper' })
  async deleteWorkpaper(
    @Param('workpaperId') workpaperId: string,
    @AuthContext() ctx: AuthContextType,
  ) {
    return this.service.deleteWorkpaper(ctx.organizationId, workpaperId);
  }

  // ==================== Helpers ====================

  private async getMember(ctx: AuthContextType) {
    if (!ctx.userId) throw new BadRequestException('User ID is required');
    const member = await db.member.findFirst({
      where: { userId: ctx.userId, organizationId: ctx.organizationId, deactivated: false },
    });
    if (!member) throw new BadRequestException('Not a member of this organization');
    return member;
  }
}
