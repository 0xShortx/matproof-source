import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import {
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import { CrosswalksService } from './crosswalks.service';

@ApiTags('Crosswalks — Cross-framework requirement mapping')
@Controller({ path: 'crosswalks', version: '1' })
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description: 'Organization ID (required for session auth, optional for API key auth)',
  required: false,
})
export class CrosswalksController {
  constructor(private readonly crosswalksService: CrosswalksService) {}

  @Get()
  @RequirePermission('framework', 'read')
  @ApiOperation({
    summary: 'List all curated cross-framework requirement crosswalks',
    description:
      'Platform-level reference data. Shows the established ISO 42001 ↔ EU AI Act, ISO 27001 ↔ ISO 42001 (etc.) requirement mappings. Each row links a source requirement to a target requirement with an evidence-inheritance level (full / partial / none) and rationale.',
  })
  @ApiResponse({ status: 200, description: 'All crosswalks' })
  async listAll() {
    return this.crosswalksService.listAll();
  }

  @Get('by-requirement/:requirementId')
  @RequirePermission('framework', 'read')
  @ApiOperation({
    summary: 'Get all crosswalks involving a specific requirement (both directions)',
    description:
      'Returns outgoing crosswalks (where this requirement is the source) and incoming crosswalks (where this requirement is the target). UIs typically render these as two adjacent panels on the requirement detail page.',
  })
  @ApiParam({ name: 'requirementId', description: 'FrameworkEditorRequirement ID' })
  @ApiResponse({ status: 200, description: 'Outgoing + incoming crosswalks' })
  async findByRequirement(@Param('requirementId') requirementId: string) {
    return this.crosswalksService.findByRequirement(requirementId);
  }
}
