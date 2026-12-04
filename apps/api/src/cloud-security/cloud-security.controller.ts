import {
  Controller,
  Post,
  Get,
  Param,
  Query,
  Headers,
  Logger,
  HttpException,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import { OrganizationId } from '../auth/auth-context.decorator';
import {
  CloudSecurityService,
  ConnectionNotFoundError,
} from './cloud-security.service';
import { ApiOperation } from '@nestjs/swagger';

@Controller({ path: 'cloud-security', version: '1' })
export class CloudSecurityController {
  private readonly logger = new Logger(CloudSecurityController.name);

  constructor(private readonly cloudSecurityService: CloudSecurityService) {}

  // @RequirePermission alone enforces nothing: PermissionGuard has to be
  // registered for the metadata to be read, and this class has no class-level
  // guard. Without @UseGuards this route looked protected in review while
  // answering anonymous callers.
  @Post('scan/:connectionId')
  @ApiOperation({
    summary: 'Run a cloud posture scan',
    description:
      'Scan the connected cloud account and return the findings when the run completes. Use the trigger endpoint instead for a large account.',
  })
  @UseGuards(HybridAuthGuard, PermissionGuard)
  @RequirePermission('integration', 'create')
  async scan(
    @Param('connectionId') connectionId: string,
    @Headers('x-organization-id') organizationId: string,
  ) {
    if (!organizationId) {
      throw new HttpException(
        'Organization ID required',
        HttpStatus.BAD_REQUEST,
      );
    }

    this.logger.log(
      `Cloud security scan requested for connection ${connectionId}`,
    );

    const result = await this.cloudSecurityService.scan(
      connectionId,
      organizationId,
    );

    if (!result.success) {
      throw new HttpException(
        {
          message: result.error || 'Scan failed',
          provider: result.provider,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }

    return {
      success: true,
      provider: result.provider,
      findingsCount: result.findings.length,
      scannedAt: result.scannedAt,
    };
  }

  @Post('trigger/:connectionId')
  @ApiOperation({
    summary: 'Queue a cloud posture scan',
    description:
      'Start a scan in the background and return a run id to poll. This is the endpoint to use for anything that takes more than a moment.',
  })
  @RequirePermission('integration', 'create')
  @UseGuards(HybridAuthGuard, PermissionGuard)
  async triggerScan(
    @Param('connectionId') connectionId: string,
    @Headers('x-organization-id') organizationId: string,
  ) {
    if (!organizationId) {
      throw new HttpException(
        'Organization ID required',
        HttpStatus.BAD_REQUEST,
      );
    }

    this.logger.log(
      `Cloud security scan trigger requested for connection ${connectionId}`,
    );

    try {
      const result = await this.cloudSecurityService.triggerScan(
        connectionId,
        organizationId,
      );
      return result;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to trigger scan';
      throw new HttpException(message, HttpStatus.BAD_REQUEST);
    }
  }

  @Get('runs/:runId')
  @ApiOperation({
    summary: 'Get a scan run',
    description:
      'The status of a queued scan and, once it has finished, its findings.',
  })
  @RequirePermission('integration', 'read')
  @UseGuards(HybridAuthGuard, PermissionGuard)
  async getRunStatus(
    @Param('runId') runId: string,
    @Query('connectionId') connectionId: string,
    @Headers('x-organization-id') organizationId: string,
  ) {
    if (!organizationId) {
      throw new HttpException(
        'Organization ID required',
        HttpStatus.BAD_REQUEST,
      );
    }

    if (!connectionId) {
      throw new HttpException(
        'connectionId query parameter is required',
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      return await this.cloudSecurityService.getRunStatus(
        runId,
        connectionId,
        organizationId,
      );
    } catch (error) {
      if (error instanceof ConnectionNotFoundError) {
        throw new HttpException('Connection not found', HttpStatus.NOT_FOUND);
      }
      const message =
        error instanceof Error ? error.message : 'Failed to get run status';
      throw new HttpException(message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
