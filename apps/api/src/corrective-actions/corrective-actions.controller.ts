import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
  ApiHeader,
  ApiSecurity,
} from '@nestjs/swagger';
import { CorrectiveActionStatus, db } from '@matproof/db';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import { RequireRoles } from '../auth/role-validator.guard';
import { AuthContext } from '../auth/auth-context.decorator';
import type { AuthContext as AuthContextType } from '../auth/types';
import { CorrectiveActionsService } from './corrective-actions.service';
import { CreateCAPDto } from './dto/create-cap.dto';
import { UpdateCAPDto } from './dto/update-cap.dto';
import { LinkEvidenceDto } from './dto/link-evidence.dto';

@ApiTags('Corrective Actions')
@Controller({ path: 'corrective-actions', version: '1' })
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  required: false,
})
export class CorrectiveActionsController {
  constructor(private readonly capService: CorrectiveActionsService) {}

  @Get()
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'Get all corrective actions for organization' })
  @ApiQuery({ name: 'findingId', required: false })
  @ApiQuery({ name: 'status', required: false, enum: CorrectiveActionStatus })
  async list(
    @Query('findingId') findingId: string | undefined,
    @Query('status') status: string | undefined,
    @AuthContext() authContext: AuthContextType,
  ) {
    if (findingId) {
      return this.capService.findByFindingId(authContext.organizationId, findingId);
    }

    let validatedStatus: CorrectiveActionStatus | undefined;
    if (status) {
      if (!Object.values(CorrectiveActionStatus).includes(status as CorrectiveActionStatus)) {
        throw new BadRequestException(`Invalid status: ${status}`);
      }
      validatedStatus = status as CorrectiveActionStatus;
    }

    return this.capService.findByOrganizationId(authContext.organizationId, validatedStatus);
  }

  @Get(':id')
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'Get corrective action by ID' })
  @ApiParam({ name: 'id' })
  async getById(
    @Param('id') id: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    return this.capService.findById(authContext.organizationId, id);
  }

  @Post()
  @RequirePermission('finding', 'create')
  @UseGuards(RequireRoles('auditor', 'admin', 'owner'))
  @ApiOperation({ summary: 'Create corrective action plan' })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  async create(
    @Body() createDto: CreateCAPDto,
    @AuthContext() authContext: AuthContextType,
  ) {
    const member = await this.getMember(authContext);
    return this.capService.create(
      authContext.organizationId,
      member.id,
      authContext.userId!,
      createDto,
    );
  }

  @Patch(':id')
  @RequirePermission('finding', 'update')
  @UseGuards(RequireRoles('auditor', 'admin', 'owner'))
  @ApiOperation({ summary: 'Update corrective action plan' })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  async update(
    @Param('id') id: string,
    @Body() updateDto: UpdateCAPDto,
    @AuthContext() authContext: AuthContextType,
  ) {
    const member = await this.getMember(authContext);
    return this.capService.update(
      authContext.organizationId,
      id,
      updateDto,
      authContext.userId!,
      member.id,
    );
  }

  @Patch(':id/verify')
  @RequirePermission('finding', 'update')
  @UseGuards(RequireRoles('auditor'))
  @ApiOperation({ summary: 'Verify corrective action (auditor only)' })
  @ApiBody({ schema: { properties: { verificationNote: { type: 'string' } } } })
  async verify(
    @Param('id') id: string,
    @Body() body: { verificationNote?: string },
    @AuthContext() authContext: AuthContextType,
  ) {
    const isAuditor = authContext.userRoles?.includes('auditor');
    const isPlatformAdmin = await this.checkPlatformAdmin(authContext.userId);
    if (!isAuditor && !isPlatformAdmin) {
      throw new ForbiddenException('Only auditors can verify corrective actions');
    }

    const member = await this.getMember(authContext);
    return this.capService.verify(
      authContext.organizationId,
      id,
      body.verificationNote,
      authContext.userId!,
      member.id,
    );
  }

  @Post(':id/evidence')
  @RequirePermission('finding', 'create')
  @UseGuards(RequireRoles('auditor', 'admin', 'owner'))
  @ApiOperation({ summary: 'Link evidence to corrective action' })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  async linkEvidence(
    @Param('id') id: string,
    @Body() linkDto: LinkEvidenceDto,
    @AuthContext() authContext: AuthContextType,
  ) {
    const member = await this.getMember(authContext);
    return this.capService.linkEvidence(
      authContext.organizationId,
      id,
      linkDto,
      authContext.userId!,
      member.id,
    );
  }

  @Delete(':id/evidence/:linkId')
  @RequirePermission('finding', 'delete')
  @UseGuards(RequireRoles('auditor', 'admin', 'owner'))
  @ApiOperation({ summary: 'Unlink evidence from corrective action' })
  async unlinkEvidence(
    @Param('id') id: string,
    @Param('linkId') linkId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    return this.capService.unlinkEvidence(authContext.organizationId, id, linkId);
  }

  @Delete(':id')
  @RequirePermission('finding', 'delete')
  @UseGuards(RequireRoles('auditor', 'admin', 'owner'))
  @ApiOperation({ summary: 'Delete corrective action' })
  async delete(
    @Param('id') id: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    return this.capService.delete(authContext.organizationId, id);
  }

  private async getMember(authContext: AuthContextType) {
    if (!authContext.userId) {
      throw new BadRequestException('User ID is required');
    }
    const member = await db.member.findFirst({
      where: {
        userId: authContext.userId,
        organizationId: authContext.organizationId,
        deactivated: false,
      },
    });
    if (!member) {
      throw new BadRequestException('User is not a member of this organization');
    }
    return member;
  }

  private async checkPlatformAdmin(userId?: string): Promise<boolean> {
    if (!userId) return false;
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { isPlatformAdmin: true },
    });
    return user?.isPlatformAdmin ?? false;
  }
}
