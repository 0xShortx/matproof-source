import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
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
import { AuthContext } from '../auth/auth-context.decorator';
import type { AuthContext as AuthContextType } from '../auth/types';
import { SignaturesService } from './signatures.service';
import { CreateSignatureDto, VerifySignatureDto } from './dto/create-signature.dto';
import type { SignatureEntityType } from '@matproof/db';

@ApiTags('Signatures')
@ApiBearerAuth()
@ApiSecurity('apikey')
@ApiHeader({ name: 'X-Organization-Id', required: false })
@UseGuards(HybridAuthGuard, PermissionGuard)
@Controller({ path: 'signatures', version: '1' })
export class SignaturesController {
  constructor(private readonly service: SignaturesService) {}

  @Get('public-key')
  @RequirePermission('signature', 'read')
  @ApiOperation({ summary: 'Get the platform Ed25519 public key (PEM) for external verification' })
  publicKey() {
    return { data: { publicKey: this.service.getPublicKeyPem(), algorithm: 'ed25519' } };
  }

  @Get()
  @RequirePermission('signature', 'read')
  @ApiOperation({ summary: 'List signatures for an entity' })
  async list(
    @AuthContext() ctx: AuthContextType,
    @Query('entityType') entityType: SignatureEntityType,
    @Query('entityId') entityId: string,
  ) {
    return {
      data: await this.service.listForEntity(ctx.organizationId, entityType, entityId),
    };
  }

  @Post()
  @RequirePermission('signature', 'create')
  @ApiOperation({ summary: 'Create a non-repudiable signature over an artefact' })
  async create(
    @AuthContext() ctx: AuthContextType,
    @Body() dto: CreateSignatureDto,
  ) {
    return {
      data: await this.service.create({
        organizationId: ctx.organizationId,
        memberId: ctx.memberId,
        entityType: dto.entityType,
        entityId: dto.entityId,
        content: dto.content,
      }),
    };
  }

  @Post(':id/verify')
  @RequirePermission('signature', 'read')
  @ApiOperation({ summary: 'Verify a signature (optionally against current content)' })
  async verify(
    @AuthContext() ctx: AuthContextType,
    @Param('id') id: string,
    @Body() dto: VerifySignatureDto,
  ) {
    return { data: await this.service.verify(id, ctx.organizationId, dto.content) };
  }
}
