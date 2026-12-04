import {
  Controller,
  ForbiddenException,
  Get,
  Header,
  UseGuards,
  Res,
} from '@nestjs/common';
import {
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { AuthContext, OrganizationId } from '../auth/auth-context.decorator';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import type { AuthContext as AuthContextType } from '../auth/types';
import { DataExportService } from './data-export.service';

@ApiTags('Data Export')
@Controller({ path: 'data-export', version: '1' })
@UseGuards(HybridAuthGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description:
    'Required for /organization endpoint (caller must be org owner).',
  required: false,
})
export class DataExportController {
  constructor(private readonly dataExportService: DataExportService) {}

  /**
   * Art. 20 GDPR — right to data portability. Owner-only.
   * Returns a JSON document containing every model row in the organization
   * that's traceable to a customer-supplied value. Attachments are listed
   * by metadata + S3 key, not inlined.
   */
  @Get('organization')
  @ApiOperation({
    summary: 'Export all organization data (Art. 20 GDPR, owner only)',
    description:
      'Returns a JSON document with the full organization dataset. Owner-only access. Attachments are returned as metadata + S3 key references; download URLs must be requested separately.',
  })
  @ApiResponse({ status: 200, description: 'JSON download of organization data' })
  @ApiResponse({ status: 403, description: 'Caller is not an organization owner' })
  @Header('Content-Type', 'application/json')
  async exportOrganization(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Res({ passthrough: false }) res: Response,
  ) {
    if (!authContext.userId) {
      throw new ForbiddenException(
        'Session-authenticated user required for data export.',
      );
    }

    const data = await this.dataExportService.buildOrganizationExport(
      organizationId,
      authContext.userId,
    );

    const orgName = (data.organization as { slug?: string; name?: string })?.slug
      || (data.organization as { name?: string })?.name
      || organizationId;
    const safeName = orgName.replace(/[^a-z0-9-]/gi, '_').toLowerCase();
    const isoDate = new Date().toISOString().split('T')[0];
    const filename = `matproof-${safeName}-export-${isoDate}.json`;

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"`,
    );
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.status(200).send(JSON.stringify(data, null, 2));
  }

  /**
   * Art. 15 GDPR — right of access for the authenticated user.
   * No organization role required — any signed-in user can fetch their own
   * profile data and member roles across orgs they belong to.
   */
  @Get('user')
  @ApiOperation({
    summary: 'Export the calling user\'s own profile data (Art. 15 GDPR)',
  })
  @ApiResponse({ status: 200, description: 'JSON download of user data' })
  @Header('Content-Type', 'application/json')
  async exportSelf(
    @AuthContext() authContext: AuthContextType,
    @Res({ passthrough: false }) res: Response,
  ) {
    if (!authContext.userId) {
      throw new ForbiddenException(
        'Session-authenticated user required for personal data export.',
      );
    }
    const data = await this.dataExportService.buildUserExport(authContext.userId);
    const isoDate = new Date().toISOString().split('T')[0];
    const userName = (data.user as { email?: string })?.email?.split('@')[0] || authContext.userId;
    const safeName = userName.replace(/[^a-z0-9-]/gi, '_').toLowerCase();
    const filename = `matproof-user-${safeName}-export-${isoDate}.json`;

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"`,
    );
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.status(200).send(JSON.stringify(data, null, 2));
  }
}

