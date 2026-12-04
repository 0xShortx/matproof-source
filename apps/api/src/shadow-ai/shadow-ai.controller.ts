import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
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
import { AuthContext, OrganizationId } from '../auth/auth-context.decorator';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import type { AuthContext as AuthContextType } from '../auth/types';
import { ListShadowAiSignalsQueryDto } from './dto/list-shadow-ai-signals.dto';
import { TriageShadowAiSignalDto } from './dto/triage-shadow-ai-signal.dto';
import { ShadowAiService } from './shadow-ai.service';

@ApiTags('Shadow AI Discovery')
@Controller({ path: 'shadow-ai', version: '1' })
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description: 'Organization ID (required for session auth, optional for API key auth)',
  required: false,
})
export class ShadowAiController {
  constructor(private readonly service: ShadowAiService) {}

  @Get('signals')
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'List discovered shadow-AI tool signals' })
  @ApiResponse({ status: 200, description: 'Signals returned' })
  @ApiResponse({ status: 403, description: 'Shadow AI Discovery not enabled' })
  async listSignals(
    @OrganizationId() organizationId: string,
    @Query() query: ListShadowAiSignalsQueryDto,
  ) {
    return this.service.list(organizationId, query);
  }

  @Post('discover')
  @HttpCode(200)
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Run endpoint discovery now',
    description:
      'Re-classifies the org’s installed-app inventory against the AI-tools catalog and refreshes device-sourced signals. The daily cron does this automatically.',
  })
  @ApiResponse({ status: 200, description: 'Discovery run; returns counts' })
  async discoverNow(@OrganizationId() organizationId: string) {
    return this.service.runDiscoveryNow(organizationId);
  }

  @Post('signals/:id/triage')
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Triage a signal',
    description:
      'sanction → promote into the AI System registry (kicks auto-classification); prohibit / ignore / review / reopen move status only.',
  })
  @ApiParam({ name: 'id', description: 'Shadow AI signal ID' })
  @ApiResponse({ status: 200, description: 'Signal triaged' })
  @ApiResponse({ status: 404, description: 'Signal not found' })
  async triage(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Body() dto: TriageShadowAiSignalDto,
  ) {
    return this.service.triage(organizationId, id, dto, authContext.memberId);
  }
}
