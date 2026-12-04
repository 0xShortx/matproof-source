import { AuthContext, OrganizationId } from '@/auth/auth-context.decorator';
import { HybridAuthGuard } from '@/auth/hybrid-auth.guard';
import { PermissionGuard } from '@/auth/permission.guard';
import { RequirePermission } from '@/auth/require-permission.decorator';
import type { AuthContext as AuthContextType } from '@/auth/types';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { EvidenceLinksService } from './evidence-links.service';

@ApiTags('Evidence Links')
@Controller({ path: 'evidence-links', version: '1' })
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description:
    'Organization ID (required for session auth, optional for API key auth)',
  required: false,
})
export class EvidenceLinksController {
  constructor(private readonly evidenceLinksService: EvidenceLinksService) {}

  @Post()
  @RequirePermission('evidence', 'create')
  @ApiOperation({
    summary: 'Link evidence to a control',
    description:
      'Create a link between an evidence submission and a control, optionally targeting a specific requirement',
  })
  async createLink(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Body() body: unknown,
  ) {
    return this.evidenceLinksService.createLink({
      organizationId,
      authContext,
      payload: body,
    });
  }

  @Delete(':id')
  @RequirePermission('evidence', 'delete')
  @ApiOperation({
    summary: 'Remove an evidence link',
    description: 'Delete the link between an evidence submission and a control',
  })
  async deleteLink(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
  ) {
    return this.evidenceLinksService.deleteLink({ id, organizationId });
  }

  @Get('by-control/:controlId')
  @RequirePermission('evidence', 'read')
  @ApiOperation({
    summary: 'Get evidence linked to a control',
    description:
      'List all evidence submissions linked to a specific control',
  })
  async getByControl(
    @OrganizationId() organizationId: string,
    @Param('controlId') controlId: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.evidenceLinksService.getByControl({
      controlId,
      organizationId,
      limit,
      offset,
    });
  }

  @Get('by-requirement/:requirementMapId')
  @RequirePermission('evidence', 'read')
  @ApiOperation({
    summary: 'Get evidence linked to a requirement',
    description:
      'List all evidence submissions linked to a specific requirement mapping',
  })
  async getByRequirement(
    @OrganizationId() organizationId: string,
    @Param('requirementMapId') requirementMapId: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.evidenceLinksService.getByRequirement({
      requirementMapId,
      organizationId,
      limit,
      offset,
    });
  }

  @Get('by-submission/:evidenceSubmissionId')
  @RequirePermission('evidence', 'read')
  @ApiOperation({
    summary: 'Get controls/requirements linked to an evidence submission',
    description:
      'List all controls and requirements that this evidence submission proves',
  })
  async getBySubmission(
    @OrganizationId() organizationId: string,
    @Param('evidenceSubmissionId') evidenceSubmissionId: string,
  ) {
    return this.evidenceLinksService.getBySubmission({
      evidenceSubmissionId,
      organizationId,
    });
  }

  @Get('coverage/:frameworkInstanceId')
  @RequirePermission('evidence', 'read')
  @ApiOperation({
    summary: 'Get evidence coverage for a framework',
    description:
      'Returns coverage report showing which requirements have evidence and which are missing',
  })
  async getCoverage(
    @OrganizationId() organizationId: string,
    @Param('frameworkInstanceId') frameworkInstanceId: string,
  ) {
    return this.evidenceLinksService.getCoverage({
      frameworkInstanceId,
      organizationId,
    });
  }
}
