import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';

import { OrganizationId } from '../auth/auth-context.decorator';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { Public } from '../auth/public.decorator';
import { RequirePermission } from '../auth/require-permission.decorator';
import { CloudPostureService } from './cloud-posture.service';
import { CreateCloudAccountDto } from './dto/create-cloud-account.dto';

/** Constant-time string compare (hash to fixed length first so length can't leak). */
function timingSafeEqualStr(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

@ApiTags('Cloud Security Posture')
@Controller({ path: 'cloud-posture', version: '1' })
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description: 'Organization ID (required for session auth, optional for API key auth)',
  required: false,
})
@UseGuards(HybridAuthGuard, PermissionGuard)
export class CloudPostureController {
  constructor(private readonly service: CloudPostureService) {}

  @Post('accounts')
  @RequirePermission('cloud-security', 'create')
  @HttpCode(201)
  @ApiOperation({ summary: 'Connect a cloud account for Prowler scanning' })
  @ApiResponse({ status: 201, description: 'Account connected' })
  async connectAccount(
    @OrganizationId() organizationId: string,
    @Body() dto: CreateCloudAccountDto,
  ) {
    return this.service.connectAccount(organizationId, dto);
  }

  @Get('accounts')
  @RequirePermission('cloud-security', 'read')
  @ApiOperation({ summary: 'List connected cloud accounts' })
  async listAccounts(@OrganizationId() organizationId: string) {
    return this.service.listAccounts(organizationId);
  }

  @Post('accounts/:id/scan')
  @RequirePermission('cloud-security', 'create')
  @HttpCode(202)
  @ApiOperation({ summary: 'Trigger a Prowler scan for a cloud account' })
  async triggerScan(
    @OrganizationId() organizationId: string,
    @Param('id') cloudAccountId: string,
  ) {
    return this.service.triggerScan(organizationId, cloudAccountId);
  }

  @Get('scans')
  @RequirePermission('cloud-security', 'read')
  @ApiOperation({ summary: 'List cloud posture scans' })
  async listScans(@OrganizationId() organizationId: string) {
    return this.service.listScans(organizationId);
  }

  @Get('scans/:id')
  @RequirePermission('cloud-security', 'read')
  @ApiOperation({ summary: 'Get a scan and its findings' })
  async getScan(
    @OrganizationId() organizationId: string,
    @Param('id') scanId: string,
  ) {
    return this.service.getScan(organizationId, scanId);
  }

  @Post('internal/scan/:accountId')
  @Public()
  @HttpCode(202)
  @ApiOperation({
    summary: 'Internal: trigger a scan from the scheduled job',
    description:
      'Called by the cloud-posture-schedule Trigger.dev task. Guarded by a shared internal secret (x-internal-secret), not the org auth guard.',
  })
  async internalScan(
    @Param('accountId') accountId: string,
    @Headers('x-organization-id') organizationId: string,
    @Headers('x-internal-secret') secret: string,
  ) {
    const expected = process.env.CLOUD_POSTURE_INTERNAL_SECRET;
    if (!expected || !secret || !timingSafeEqualStr(secret, expected)) {
      throw new ForbiddenException('Invalid internal secret');
    }
    if (!organizationId) {
      throw new BadRequestException('Missing x-organization-id');
    }
    return this.service.triggerScan(organizationId, accountId);
  }

  @Post('webhook')
  @Public()
  @HttpCode(200)
  @ApiOperation({
    summary: 'Receive cloud scan results from the Prowler engine',
    description:
      'Public endpoint. Authenticated via the per-scan webhook token echoed by the engine (sha256 compared to the stored hash), not the org auth guard.',
  })
  @ApiResponse({ status: 200, description: 'Webhook handled' })
  async handleWebhook(
    @Req() request: Request,
    @Body() body: Record<string, unknown>,
  ) {
    const headerToken = request.header('x-webhook-token') ?? undefined;
    return this.service.handleWebhook(body, { webhookToken: headerToken });
  }
}
