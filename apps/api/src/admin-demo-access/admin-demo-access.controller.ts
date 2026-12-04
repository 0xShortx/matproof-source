import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Req,
  HttpException,
  HttpStatus,
  Logger,
  UseGuards,
} from '@nestjs/common';
import {
  AdminDemoAccessService,
  DEMO_ACCESS_ROLES,
  type DemoAccessRole,
} from './admin-demo-access.service';
import { PlatformAdminGuard } from '../auth/platform-admin.guard';

@Controller({ path: 'admin/demo-access', version: '1' })
@UseGuards(PlatformAdminGuard)
export class AdminDemoAccessController {
  private readonly logger = new Logger(AdminDemoAccessController.name);

  constructor(private readonly adminDemoAccessService: AdminDemoAccessService) {}

  /**
   * List all demo access users (members + pending invitations)
   */
  @Get()
  async listDemoAccess() {
    return this.adminDemoAccessService.listDemoAccess();
  }

  /**
   * Grant demo access to an email
   */
  @Post()
  async grantAccess(
    @Body() body: { email: string; role?: string },
    @Req() request: { userId?: string },
  ) {
    if (!body.email) {
      throw new HttpException('email is required', HttpStatus.BAD_REQUEST);
    }

    // Invitation.role is a plain String column (BetterAuth constraint), so the
    // DB will not reject a bogus or privileged role — validate it here.
    const role = (body.role ?? 'auditor') as DemoAccessRole;
    if (!DEMO_ACCESS_ROLES.includes(role)) {
      throw new HttpException(
        `role must be one of: ${DEMO_ACCESS_ROLES.join(', ')}`,
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      return await this.adminDemoAccessService.grantAccess(
        body.email,
        request.userId!,
        role,
      );
    } catch (error: any) {
      this.logger.error('Failed to grant demo access:', error);
      if (error?.code === 'P2002') {
        throw new HttpException(
          'This email already has a pending invitation',
          HttpStatus.CONFLICT,
        );
      }
      throw new HttpException(
        error?.message || 'Failed to grant demo access',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Revoke a member's demo access
   */
  @Patch('members/:id/revoke')
  async revokeMember(@Param('id') id: string) {
    try {
      return await this.adminDemoAccessService.revokeMember(id);
    } catch (error: any) {
      this.logger.error(`Failed to revoke member ${id}:`, error);
      throw new HttpException(
        error?.message || 'Failed to revoke access',
        error?.status || HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Restore a member's demo access
   */
  @Patch('members/:id/restore')
  async restoreMember(@Param('id') id: string) {
    try {
      return await this.adminDemoAccessService.restoreMember(id);
    } catch (error: any) {
      this.logger.error(`Failed to restore member ${id}:`, error);
      throw new HttpException(
        error?.message || 'Failed to restore access',
        error?.status || HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Remove a member from the demo org
   */
  @Delete('members/:id')
  async removeMember(@Param('id') id: string) {
    try {
      return await this.adminDemoAccessService.removeMember(id);
    } catch (error: any) {
      this.logger.error(`Failed to remove member ${id}:`, error);
      throw new HttpException(
        error?.message || 'Failed to remove member',
        error?.status || HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Cancel a pending invitation
   */
  @Delete('invitations/:id')
  async cancelInvitation(@Param('id') id: string) {
    try {
      return await this.adminDemoAccessService.cancelInvitation(id);
    } catch (error: any) {
      this.logger.error(`Failed to cancel invitation ${id}:`, error);
      throw new HttpException(
        error?.message || 'Failed to cancel invitation',
        error?.status || HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
