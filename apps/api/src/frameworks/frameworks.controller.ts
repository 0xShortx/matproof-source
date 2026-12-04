import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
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
import {
  AuthContext,
  OrganizationId,
} from '../auth/auth-context.decorator';
import type { AuthContext as AuthContextType } from '../auth/types';
import { FrameworksService } from './frameworks.service';
import { FrameworkSyncService } from './framework-versioning/framework-sync.service';
import { FrameworkRollbackService } from './framework-versioning/framework-rollback.service';
import { SyncFrameworkDto } from './dto/sync-framework.dto';
import { RollbackFrameworkDto } from './dto/rollback-framework.dto';
import { CreateCustomFrameworkDto } from './dto/create-custom-framework.dto';
import { CreateCustomRequirementDto } from './dto/create-custom-requirement.dto';
import { LinkRequirementsDto } from './dto/link-requirements.dto';
import { LinkControlsDto } from './dto/link-controls.dto';
import { UpdateCustomFrameworkDto } from './dto/update-custom-framework.dto';
import { UpdateCustomRequirementDto } from './dto/update-custom-requirement.dto';

/**
 * Versioning operations on org-scoped FrameworkInstance rows. Read-side
 * framework data still flows through Next.js server components reading
 * Prisma directly — only the four versioning ops here need the API surface
 * for the customer-facing review-update flow + sync history.
 */
@ApiTags('Frameworks')
@ApiBearerAuth()
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description:
    'Organization ID (required for session auth, optional for API key auth)',
  required: false,
})
@UseGuards(HybridAuthGuard, PermissionGuard)
@Controller({ path: 'frameworks', version: '1' })
export class FrameworksController {
  constructor(
    private readonly frameworksService: FrameworksService,
    private readonly syncService: FrameworkSyncService,
    private readonly rollbackService: FrameworkRollbackService,
  ) {}

  @Get(':id/update-status')
  @RequirePermission('framework', 'read')
  @ApiOperation({
    summary:
      'Get whether a newer framework version is available for this instance',
  })
  async getUpdateStatus(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
  ) {
    const data = await this.frameworksService.getUpdateStatus({
      organizationId,
      frameworkInstanceId: id,
    });
    return { data };
  }

  @Get(':id/update-preview')
  @RequirePermission('framework', 'read')
  @ApiOperation({
    summary:
      'Preview what would change if this instance synced to its framework latest version',
  })
  async getUpdatePreview(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
  ) {
    const data = await this.frameworksService.getUpdatePreview({
      organizationId,
      frameworkInstanceId: id,
    });
    return { data };
  }

  @Post(':id/sync')
  @RequirePermission('framework', 'update')
  @ApiOperation({
    summary: 'Sync a framework instance to a target FrameworkVersion',
  })
  async syncFramework(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
    @Body() body: SyncFrameworkDto,
    @AuthContext() authContext: AuthContextType,
  ) {
    if (!authContext.memberId) {
      throw new BadRequestException(
        'Member ID not available — sync requires session auth',
      );
    }
    const result = await this.syncService.sync({
      organizationId,
      frameworkInstanceId: id,
      targetVersionId: body.targetVersionId,
      memberId: authContext.memberId,
    });
    return { data: result };
  }

  @Post(':id/rollback')
  @RequirePermission('framework', 'update')
  @ApiOperation({
    summary:
      'Roll back a previously-applied FrameworkSyncOperation within rollbackExpiresAt',
  })
  async rollbackFramework(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
    @Body() body: RollbackFrameworkDto,
    @AuthContext() authContext: AuthContextType,
  ) {
    if (!authContext.memberId) {
      throw new BadRequestException(
        'Member ID not available — rollback requires session auth',
      );
    }
    const result = await this.rollbackService.rollback({
      organizationId,
      frameworkInstanceId: id,
      syncOperationId: body.syncOperationId,
      memberId: authContext.memberId,
    });
    return { data: result };
  }

  @Get(':id/sync-history')
  @RequirePermission('framework', 'read')
  @ApiOperation({
    summary: 'List sync + rollback operations for this framework instance',
  })
  async getSyncHistory(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
  ) {
    const data = await this.frameworksService.getSyncHistory({
      organizationId,
      frameworkInstanceId: id,
    });
    return { data };
  }

  @Post('custom')
  @RequirePermission('framework', 'create')
  @ApiOperation({
    summary:
      'Create a custom framework for this organization (DORA/NIS2 country overlay etc.)',
  })
  async createCustom(
    @OrganizationId() organizationId: string,
    @Body() dto: CreateCustomFrameworkDto,
  ) {
    const data = await this.frameworksService.createCustom(organizationId, dto);
    return { data };
  }

  @Post(':id/requirements')
  @RequirePermission('framework', 'update')
  @ApiOperation({ summary: 'Add a custom requirement to a framework instance' })
  async createRequirement(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
    @Body() dto: CreateCustomRequirementDto,
  ) {
    const data = await this.frameworksService.createRequirement(
      id,
      organizationId,
      dto,
    );
    return { data };
  }

  @Post(':id/requirements/link')
  @RequirePermission('framework', 'update')
  @ApiOperation({
    summary:
      'Link (clone) existing requirements from another framework into this one',
  })
  async linkRequirements(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
    @Body() dto: LinkRequirementsDto,
  ) {
    const data = await this.frameworksService.linkRequirements(
      id,
      organizationId,
      dto.requirementIds,
    );
    return { data };
  }

  @Post(':id/requirements/:requirementKey/controls/link')
  @RequirePermission('framework', 'update')
  @ApiOperation({ summary: 'Link existing org controls to a requirement' })
  async linkControls(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
    @Param('requirementKey') requirementKey: string,
    @Body() dto: LinkControlsDto,
  ) {
    const data = await this.frameworksService.linkControlsToRequirement(
      id,
      requirementKey,
      organizationId,
      dto.controlIds,
    );
    return { data };
  }

  @Patch(':id')
  @RequirePermission('framework', 'update')
  @ApiOperation({
    summary: 'Edit metadata of a custom framework (rejects platform ones)',
  })
  async updateCustom(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
    @Body() dto: UpdateCustomFrameworkDto,
  ) {
    const data = await this.frameworksService.updateCustom(
      id,
      organizationId,
      dto,
    );
    return { data };
  }

  @Delete(':id')
  @RequirePermission('framework', 'delete')
  @ApiOperation({
    summary: 'Delete a custom framework (rejects platform ones)',
  })
  async deleteCustom(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
  ) {
    const data = await this.frameworksService.deleteCustom(id, organizationId);
    return { data };
  }

  @Patch(':id/requirements/:requirementKey')
  @RequirePermission('framework', 'update')
  @ApiOperation({ summary: 'Edit a custom requirement on a framework' })
  async updateRequirement(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
    @Param('requirementKey') requirementKey: string,
    @Body() dto: UpdateCustomRequirementDto,
  ) {
    const data = await this.frameworksService.updateRequirement(
      id,
      requirementKey,
      organizationId,
      dto,
    );
    return { data };
  }

  @Delete(':id/requirements/:requirementKey')
  @RequirePermission('framework', 'update')
  @ApiOperation({ summary: 'Delete a custom requirement from a framework' })
  async deleteRequirement(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
    @Param('requirementKey') requirementKey: string,
  ) {
    const data = await this.frameworksService.deleteRequirement(
      id,
      requirementKey,
      organizationId,
    );
    return { data };
  }

  @Delete(':id/requirements/:requirementKey/controls/:controlId')
  @RequirePermission('framework', 'update')
  @ApiOperation({
    summary:
      'Unlink a control from a requirement (custom frameworks only)',
  })
  async unlinkControl(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
    @Param('requirementKey') requirementKey: string,
    @Param('controlId') controlId: string,
  ) {
    const data = await this.frameworksService.unlinkControlFromRequirement(
      id,
      requirementKey,
      controlId,
      organizationId,
    );
    return { data };
  }
}
