import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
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
import { CreateFriaDto } from './dto/create-fria.dto';
import { UpdateFriaDto } from './dto/update-fria.dto';
import { ListFriaQueryDto } from './dto/list-fria.dto';
import { FriaService } from './fria.service';

@ApiTags('FRIA — EU AI Act Art. 27')
@Controller({ path: 'fria', version: '1' })
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description: 'Organization ID (required for session auth, optional for API key auth)',
  required: false,
})
export class FriaController {
  constructor(private readonly friaService: FriaService) {}

  @Get()
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'List FRIAs (paginated, filterable by status / aiSystemId)' })
  @ApiResponse({ status: 200, description: 'Paginated FRIA list' })
  async list(
    @OrganizationId() organizationId: string,
    @Query() query: ListFriaQueryDto,
  ) {
    return this.friaService.list(organizationId, query);
  }

  @Get(':id')
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'Get a single FRIA with all sections' })
  @ApiParam({ name: 'id', description: 'FRIA ID' })
  @ApiResponse({ status: 200, description: 'FRIA detail' })
  @ApiResponse({ status: 404, description: 'FRIA not found' })
  async getById(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.friaService.findById(id, organizationId);
  }

  @Post()
  @RequirePermission('finding', 'create')
  @ApiOperation({ summary: 'Create a FRIA for an AI system' })
  @ApiBody({ type: CreateFriaDto })
  @ApiResponse({ status: 201, description: 'FRIA created' })
  @ApiResponse({ status: 404, description: 'AI System not found in organization' })
  async create(
    @Body() dto: CreateFriaDto,
    @OrganizationId() organizationId: string,
  ) {
    return this.friaService.create(organizationId, dto);
  }

  @Patch(':id')
  @RequirePermission('finding', 'update')
  @ApiOperation({ summary: 'Update FRIA section(s) (Art. 27(1)(a)-(d))' })
  @ApiParam({ name: 'id', description: 'FRIA ID' })
  @ApiBody({ type: UpdateFriaDto })
  @ApiResponse({ status: 200, description: 'FRIA updated' })
  @ApiResponse({ status: 400, description: 'Status disallows edits (approved/archived)' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateFriaDto,
    @OrganizationId() organizationId: string,
  ) {
    return this.friaService.updateSections(id, organizationId, dto);
  }

  @Post(':id/generate-draft')
  @HttpCode(202)
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Trigger LLM scaffold of all Art. 27(1) sections',
    description:
      'Fires the fria-generator Trigger.dev task. Overwrites the editable section columns AND llmDraft. Use only on draft / needs_update FRIAs.',
  })
  @ApiParam({ name: 'id', description: 'FRIA ID' })
  @ApiResponse({ status: 202, description: 'Generator task queued; returns runId' })
  async generateDraft(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.friaService.generateDraft(id, organizationId);
  }

  @Get(':id/run-status')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Get the current fria-generator run status',
    description:
      'Returns the live state of the most recent fria-generator task for this FRIA. Used by the UI to poll while the "Generating..." badge is visible. When no run is in-flight, returns isCompleted=true so the client renders a no-op state without special-casing.',
  })
  @ApiParam({ name: 'id', description: 'FRIA ID' })
  @ApiResponse({ status: 200, description: 'Run status' })
  @ApiResponse({ status: 404, description: 'FRIA not found' })
  async getRunStatus(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.friaService.getRunStatus(id, organizationId);
  }

  @Post(':id/submit-for-review')
  @RequirePermission('finding', 'update')
  @ApiOperation({ summary: 'Transition: draft / needs_update → in_review' })
  @ApiParam({ name: 'id', description: 'FRIA ID' })
  @ApiResponse({ status: 200, description: 'Status updated' })
  @ApiResponse({ status: 400, description: 'Invalid status transition' })
  async submitForReview(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.friaService.submitForReview(id, organizationId);
  }

  @Post(':id/approve')
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Transition: in_review → approved (sets approvedAt + approvedById)',
    description:
      'Requires session auth — captures the approving member from the session context. Approved FRIAs become read-only until transitioned to needs_update.',
  })
  @ApiParam({ name: 'id', description: 'FRIA ID' })
  @ApiResponse({ status: 200, description: 'FRIA approved' })
  @ApiResponse({ status: 400, description: 'Invalid status transition or missing member context' })
  async approve(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    return this.friaService.approve(id, organizationId, authContext.memberId);
  }

  @Post(':id/mark-needs-update')
  @RequirePermission('finding', 'update')
  @ApiOperation({ summary: 'Transition: any → needs_update (e.g. after substantial modification)' })
  @ApiParam({ name: 'id', description: 'FRIA ID' })
  @ApiResponse({ status: 200, description: 'Status updated' })
  async markNeedsUpdate(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.friaService.markNeedsUpdate(id, organizationId);
  }

  @Get(':id/export-pdf')
  @Header('Content-Type', 'application/pdf')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Export FRIA as PDF',
    description:
      'Returns the full FRIA rendered as PDF: Art. 27(1) sections, risk evaluation per Charter right, oversight & mitigation measures, citations, and approver signature block.',
  })
  @ApiParam({ name: 'id', description: 'FRIA ID' })
  @ApiResponse({ status: 200, description: 'application/pdf stream' })
  async exportPdf(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { filename, bytes } = await this.friaService.exportPdf(
      id,
      organizationId,
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"`,
    );
    res.setHeader('Content-Length', String(bytes.length));
    return new StreamableFile(bytes);
  }

  @Delete(':id')
  @RequirePermission('finding', 'delete')
  @ApiOperation({
    summary: 'Soft-archive a FRIA (status=archived + archivedAt)',
    description: 'FRIAs are never hard-deleted — they are retained for audit per Art. 27(3).',
  })
  @ApiParam({ name: 'id', description: 'FRIA ID' })
  @ApiResponse({ status: 200, description: 'FRIA archived' })
  async archive(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.friaService.archive(id, organizationId);
  }
}
