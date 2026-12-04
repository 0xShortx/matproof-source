import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBody,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { AuthContext, OrganizationId } from '../auth/auth-context.decorator';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import type { AuthContext as AuthContextType } from '../auth/types';
import { CreateResilienceProgrammeDto } from './dto/create-resilience-programme.dto';
import { UpdateResilienceProgrammeDto } from './dto/update-resilience-programme.dto';
import { ListResilienceProgrammesQueryDto } from './dto/list-resilience-programmes.dto';
import { ResilienceProgrammesService } from './resilience-programmes.service';

@ApiTags('DORA Resilience Testing Programme — Art. 24–27')
@Controller({ path: 'resilience-testing-programmes', version: '1' })
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description: 'Organization ID (required for session auth, optional for API key auth)',
  required: false,
})
export class ResilienceProgrammesController {
  constructor(private readonly service: ResilienceProgrammesService) {}

  @Get()
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'List resilience testing programmes (paginated, filterable)' })
  @ApiResponse({ status: 200, description: 'Paginated programme list' })
  async list(
    @OrganizationId() organizationId: string,
    @Query() query: ListResilienceProgrammesQueryDto,
  ) {
    return this.service.list(organizationId, query);
  }

  @Get(':id')
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'Get a single programme with all Art. 24–27 sections' })
  @ApiParam({ name: 'id', description: 'Programme ID' })
  @ApiResponse({ status: 200, description: 'Programme detail' })
  @ApiResponse({ status: 404, description: 'Programme not found' })
  async getById(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.service.findById(id, organizationId);
  }

  @Post()
  @RequirePermission('finding', 'create')
  @ApiOperation({
    summary: 'Create a resilience testing programme for a DORA framework instance',
    description:
      'Requires BOTH the Penetration Testing and Compliance products. Assembles the in-period test scope + TLPT cadence at creation.',
  })
  @ApiBody({ type: CreateResilienceProgrammeDto })
  @ApiResponse({ status: 201, description: 'Programme created' })
  @ApiResponse({ status: 403, description: 'Missing pentest and/or compliance product' })
  @ApiResponse({ status: 404, description: 'DORA framework instance not found' })
  async create(
    @Body() dto: CreateResilienceProgrammeDto,
    @OrganizationId() organizationId: string,
  ) {
    return this.service.create(organizationId, dto);
  }

  @Patch(':id')
  @RequirePermission('finding', 'update')
  @ApiOperation({ summary: 'Update programme section(s) (Art. 24–27)' })
  @ApiParam({ name: 'id', description: 'Programme ID' })
  @ApiBody({ type: UpdateResilienceProgrammeDto })
  @ApiResponse({ status: 200, description: 'Programme updated' })
  @ApiResponse({ status: 400, description: 'Status disallows edits (approved/archived)' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateResilienceProgrammeDto,
    @OrganizationId() organizationId: string,
  ) {
    return this.service.updateSections(id, organizationId, dto);
  }

  @Post(':id/generate')
  @HttpCode(202)
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Trigger the LLM scaffold of all Art. 24–27 sections',
    description:
      'Fires the resilience-programme-generator task over the in-period pentest runs. Overwrites the section columns + llmDraft. Refreshes the test scope + TLPT cadence.',
  })
  @ApiParam({ name: 'id', description: 'Programme ID' })
  @ApiResponse({ status: 202, description: 'Generator task queued; returns runId' })
  async generate(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.service.generateDraft(id, organizationId);
  }

  @Get(':id/run-status')
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'Get the current generator run status (UI polling)' })
  @ApiParam({ name: 'id', description: 'Programme ID' })
  @ApiResponse({ status: 200, description: 'Run status' })
  async getRunStatus(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.service.getRunStatus(id, organizationId);
  }

  @Post(':id/submit-for-review')
  @RequirePermission('finding', 'update')
  @ApiOperation({ summary: 'Transition: draft / needs_update → in_review' })
  @ApiParam({ name: 'id', description: 'Programme ID' })
  @ApiResponse({ status: 200, description: 'Status updated' })
  async submitForReview(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.service.submitForReview(id, organizationId);
  }

  @Post(':id/approve')
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Transition: in_review → approved (sets approvedAt + approvedById)',
    description: 'Requires session auth — captures the approving member.',
  })
  @ApiParam({ name: 'id', description: 'Programme ID' })
  @ApiResponse({ status: 200, description: 'Programme approved' })
  @ApiResponse({ status: 400, description: 'Invalid transition or missing member context' })
  async approve(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    return this.service.approve(id, organizationId, authContext.memberId);
  }

  @Post(':id/mark-needs-update')
  @RequirePermission('finding', 'update')
  @ApiOperation({ summary: 'Transition: any → needs_update' })
  @ApiParam({ name: 'id', description: 'Programme ID' })
  @ApiResponse({ status: 200, description: 'Status updated' })
  async markNeedsUpdate(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.service.markNeedsUpdate(id, organizationId);
  }

  @Delete(':id')
  @RequirePermission('finding', 'delete')
  @ApiOperation({
    summary: 'Soft-archive a programme (status=archived + archivedAt)',
    description: 'Programmes are retained for audit, never hard-deleted.',
  })
  @ApiParam({ name: 'id', description: 'Programme ID' })
  @ApiResponse({ status: 200, description: 'Programme archived' })
  async archive(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.service.archive(id, organizationId);
  }
}
