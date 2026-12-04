import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { OrganizationId } from '../auth/auth-context.decorator';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import { BrowserAuthProfileService } from './browser-auth-profile.service';
import {
  BrowserAuthProfileResponseDto,
  RecordSignInOutcomeDto,
  UpsertBrowserAuthProfileDto,
} from './dto/browser-auth-profile.dto';

/**
 * Vendor connections: the signed-in browser sessions used to capture evidence
 * from behind a login.
 *
 * Reuses the `integration` permission, matching BrowserbaseController — a
 * connection is conceptually a third-party integration, and inventing a new
 * resource here would leave existing roles with no grant for it.
 */
@ApiTags('Browser Connections')
@Controller({ path: 'browser-connections', version: '1' })
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description: 'Organization the connection belongs to',
  required: false,
})
export class BrowserAuthProfilesController {
  constructor(private readonly profiles: BrowserAuthProfileService) {}

  @Get()
  @RequirePermission('integration', 'read')
  @ApiOperation({ summary: 'List vendor connections for the organization' })
  @ApiResponse({ status: 200, type: [BrowserAuthProfileResponseDto] })
  async list(@OrganizationId() organizationId: string) {
    return this.profiles.listProfiles(organizationId);
  }

  @Get(':id')
  @RequirePermission('integration', 'read')
  @ApiParam({ name: 'id', description: 'Connection id' })
  @ApiOperation({ summary: 'Get a single vendor connection' })
  @ApiResponse({ status: 200, type: BrowserAuthProfileResponseDto })
  async get(@OrganizationId() organizationId: string, @Param('id') id: string) {
    return this.profiles.getProfile(organizationId, id);
  }

  @Post()
  @RequirePermission('integration', 'create')
  @ApiOperation({
    summary: 'Create or reconnect a vendor connection',
    description:
      'Idempotent per (organization, hostname, login identity): reconnecting an ' +
      'account repoints the existing connection at the new browser session ' +
      'rather than creating a duplicate, so automations bound to it keep working.',
  })
  @ApiResponse({ status: 201, type: BrowserAuthProfileResponseDto })
  async upsert(
    @OrganizationId() organizationId: string,
    @Body() dto: UpsertBrowserAuthProfileDto,
  ) {
    return this.profiles.upsertProfile({ organizationId, ...dto });
  }

  @Post(':id/sign-in-outcome')
  @RequirePermission('integration', 'update')
  @ApiParam({ name: 'id', description: 'Connection id' })
  @ApiOperation({
    summary: 'Record the result of a connect/sign-in attempt',
    description:
      'Diagnostic breadcrumb, separate from status: it lets a "cannot connect" ' +
      'report be answered from the connection row alone, after run logs age out.',
  })
  @ApiResponse({ status: 201, type: BrowserAuthProfileResponseDto })
  async recordOutcome(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
    @Body() dto: RecordSignInOutcomeDto,
  ) {
    return this.profiles.recordSignInOutcome({
      organizationId,
      profileId: id,
      ...dto,
    });
  }

  @Delete(':id')
  @RequirePermission('integration', 'delete')
  @ApiParam({ name: 'id', description: 'Connection id' })
  @ApiOperation({
    summary: 'Remove a vendor connection',
    description:
      'Automations and past runs survive with their connection reference ' +
      'cleared — losing configuration or captured evidence because a ' +
      'connection was removed would be worse than an automation needing a re-bind.',
  })
  @ApiResponse({ status: 200 })
  async remove(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
  ) {
    return this.profiles.deleteProfile(organizationId, id);
  }
}
