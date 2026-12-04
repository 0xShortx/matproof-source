import {
  Controller,
  Get,
  Put,
  Delete,
  Param,
  Body,
  Query,
  HttpException,
  HttpStatus,
  Logger,
  UseGuards,
} from '@nestjs/common';
import { tasks } from '@trigger.dev/sdk/v3';
import { AiAgentCredentialRepository } from '../repositories/ai-agent-credential.repository';
import { CredentialVaultService } from '../services/credential-vault.service';
import { HybridAuthGuard } from '../../auth/hybrid-auth.guard';
import { PermissionGuard } from '../../auth/permission.guard';
import { RequirePermission } from '../../auth/require-permission.decorator';
import { ApiOperation, ApiSecurity } from '@nestjs/swagger';
import { OrganizationId } from '../../auth/auth-context.decorator';

interface UpsertCredentialDto {
  credentials: Record<string, string>;
  label?: string;
}

// Provider slugs that have an `ai-system-discover-from-integrations` Trigger.dev
// task wired up. When a credential for one of these is saved, kick off discovery
// in the background so AiSystem rows materialise without further user action.
const AI_DISCOVERY_PROVIDERS = new Set([
  'openai',
  'anthropic',
  'huggingface',
  'wandb',
  'mistral',
]);

@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@Controller({ path: 'integrations/ai-agent-credentials', version: '1' })
export class AiAgentCredentialsController {
  private readonly logger = new Logger(AiAgentCredentialsController.name);

  constructor(
    private readonly repository: AiAgentCredentialRepository,
    private readonly credentialVaultService: CredentialVaultService,
  ) {}

  /**
   * List which integrations have stored AI agent credentials for an org.
   * Returns integration IDs + labels + timestamps (no decrypted data).
   */
  @Get()
  @ApiOperation({
    summary: 'List stored AI agent credentials',
    description:
      'Which integrations have credentials stored for the AI agent, with labels and timestamps. No credential values are returned.',
  })
  @RequirePermission('integration', 'read')
  async list(@OrganizationId() organizationId: string) {
    if (!organizationId) {
      throw new HttpException(
        'organizationId is required',
        HttpStatus.BAD_REQUEST,
      );
    }

    const credentials =
      await this.repository.listByOrganization(organizationId);

    return credentials;
  }

  /**
   * Upsert (save/update) credentials for an AI agent integration.
   * Encrypts all credential fields via CredentialVaultService.
   */
  @Put(':integrationId')
  @ApiOperation({
    summary: 'Save AI agent credentials',
    description:
      'Store or replace the credentials the AI agent uses for one integration. Every field is encrypted in the credential vault.',
  })
  @RequirePermission('integration', 'update')
  async upsert(
    @Param('integrationId') integrationId: string,
    @OrganizationId() organizationId: string,
    @Body() body: UpsertCredentialDto,
  ) {
    if (!organizationId) {
      throw new HttpException(
        'organizationId is required',
        HttpStatus.BAD_REQUEST,
      );
    }

    if (!body.credentials || Object.keys(body.credentials).length === 0) {
      throw new HttpException(
        'credentials object is required',
        HttpStatus.BAD_REQUEST,
      );
    }

    // Encrypt each credential field
    const encryptedPayload: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(body.credentials)) {
      if (typeof value === 'string' && value.trim().length > 0) {
        encryptedPayload[key] =
          await this.credentialVaultService.encrypt(value);
      }
    }

    const result = await this.repository.upsert(
      organizationId,
      integrationId,
      encryptedPayload,
      body.label,
    );

    this.logger.log(
      `Saved AI agent credentials for ${integrationId}, org: ${organizationId}`,
    );

    // Fire-and-forget AI System discovery for supported providers.
    if (AI_DISCOVERY_PROVIDERS.has(integrationId)) {
      try {
        await tasks.trigger('ai-system-discover-from-integrations', {
          organizationId,
          integrationId,
        });
        this.logger.log(
          `Triggered AI system discovery for ${integrationId}, org: ${organizationId}`,
        );
      } catch (err) {
        // Don't fail the credential save on discovery-trigger error
        this.logger.warn(
          `Failed to trigger discovery for ${integrationId}: ${(err as Error).message}`,
        );
      }
    }

    return {
      integrationId: result.integrationId,
      label: result.label,
      updatedAt: result.updatedAt,
    };
  }

  /**
   * Delete credentials for an AI agent integration.
   */
  @Delete(':integrationId')
  @ApiOperation({
    summary: 'Delete AI agent credentials',
    description: 'Remove the stored credentials for one integration.',
  })
  @RequirePermission('integration', 'delete')
  async remove(
    @Param('integrationId') integrationId: string,
    @OrganizationId() organizationId: string,
  ) {
    if (!organizationId) {
      throw new HttpException(
        'organizationId is required',
        HttpStatus.BAD_REQUEST,
      );
    }

    const existing = await this.repository.findByOrgAndIntegration(
      organizationId,
      integrationId,
    );

    if (!existing) {
      throw new HttpException('Credential not found', HttpStatus.NOT_FOUND);
    }

    await this.repository.delete(organizationId, integrationId);

    this.logger.log(
      `Deleted AI agent credentials for ${integrationId}, org: ${organizationId}`,
    );

    return { success: true };
  }
}
