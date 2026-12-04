import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import { OrganizationId } from '../auth/auth-context.decorator';
import { ControlsService } from './controls.service';
import { LinkPoliciesDto } from './dto/link-policies.dto';
import { LinkTasksDto } from './dto/link-tasks.dto';
import { LinkRequirementsToControlDto } from './dto/link-requirements.dto';

/**
 * Controls API surface. CRUD ops on controls are still handled via
 * Next.js server components in apps/app — the API exists only for
 * link/unlink operations that the customer-facing UI invokes via the
 * shared API client (so that the same RBAC as other write ops applies).
 */
@ApiTags('Controls')
@ApiBearerAuth()
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description:
    'Organization ID (required for session auth, optional for API key auth)',
  required: false,
})
@UseGuards(HybridAuthGuard, PermissionGuard)
@Controller({ path: 'controls', version: '1' })
export class ControlsController {
  constructor(private readonly controlsService: ControlsService) {}

  @Post(':id/policies/link')
  @RequirePermission('control', 'update')
  @ApiOperation({ summary: 'Link existing policies to a control' })
  async linkPolicies(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
    @Body() dto: LinkPoliciesDto,
  ) {
    const data = await this.controlsService.linkPolicies(
      id,
      organizationId,
      dto.policyIds,
    );
    return { data };
  }

  @Post(':id/tasks/link')
  @RequirePermission('control', 'update')
  @ApiOperation({ summary: 'Link existing tasks to a control' })
  async linkTasks(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
    @Body() dto: LinkTasksDto,
  ) {
    const data = await this.controlsService.linkTasks(
      id,
      organizationId,
      dto.taskIds,
    );
    return { data };
  }

  @Post(':id/requirements/link')
  @RequirePermission('control', 'update')
  @ApiOperation({ summary: 'Link existing requirements to a control' })
  async linkRequirements(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
    @Body() dto: LinkRequirementsToControlDto,
  ) {
    const data = await this.controlsService.linkRequirements(
      id,
      organizationId,
      dto.requirements,
    );
    return { data };
  }
}
