import { Controller, Delete, UseGuards, BadRequestException } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { AuthContext } from '../auth/auth-context.decorator';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import type { AuthContext as AuthContextType } from '../auth/types';
import { UsersService } from './users.service';

@ApiTags('Users')
@Controller({ path: 'users', version: '1' })
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Delete('me')
  @RequirePermission('organization', 'delete')
  @ApiOperation({ summary: 'Delete own user account (GDPR Art. 17)' })
  @ApiResponse({ status: 200, description: 'User account permanently deleted' })
  @ApiResponse({ status: 403, description: 'Cannot delete: sole owner of organization(s)' })
  async deleteOwnAccount(
    @AuthContext() authContext: AuthContextType,
  ) {
    if (!authContext.userId) {
      throw new BadRequestException('User authentication required');
    }
    return this.usersService.deleteUser(authContext.userId);
  }
}
