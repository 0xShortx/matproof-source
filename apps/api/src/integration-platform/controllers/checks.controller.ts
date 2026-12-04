import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  HttpException,
  HttpStatus,
  Logger,
  UseGuards,
} from '@nestjs/common';
import {
  getManifest,
  getAvailableChecks,
  findingsRequireReview,
  runAllChecks,
} from '@matproof/integration-platform';
import {
  decideAggregateRunStatus,
  type CheckResultStatus,
} from '../utils/task-check-evaluation';
import { db } from '@matproof/db';
import { tasks } from '@trigger.dev/sdk';
import { ConnectionRepository } from '../repositories/connection.repository';
import { CredentialVaultService } from '../services/credential-vault.service';
import { OAuthCredentialsService } from '../services/oauth-credentials.service';
import { ProviderRepository } from '../repositories/provider.repository';
import { CheckRunRepository } from '../repositories/check-run.repository';
import { getStringValue, toStringCredentials } from '../utils/credential-utils';
import { HybridAuthGuard } from '../../auth/hybrid-auth.guard';
import { PermissionGuard } from '../../auth/permission.guard';
import { RequirePermission } from '../../auth/require-permission.decorator';
import { OrganizationId } from '../../auth/auth-context.decorator';
import { ApiOperation, ApiSecurity } from '@nestjs/swagger';

interface RunChecksDto {
  checkId?: string;
  /** Queue the run on Trigger.dev and return immediately instead of blocking. */
  async?: boolean;
}

@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@Controller({ path: 'integrations/checks', version: '1' })
export class ChecksController {
  private readonly logger = new Logger(ChecksController.name);

  constructor(
    private readonly connectionRepository: ConnectionRepository,
    private readonly providerRepository: ProviderRepository,
    private readonly credentialVaultService: CredentialVaultService,
    private readonly checkRunRepository: CheckRunRepository,
    private readonly oauthCredentialsService: OAuthCredentialsService,
  ) {}

  /**
   * List available checks for a provider
   */
  @Get('providers/:providerSlug')
  @ApiOperation({
    summary: "List a provider's checks",
    description:
      'Every check this provider offers, with the control or task each one produces evidence for. Reads the manifest, so it works before a connection exists.',
  })
  @RequirePermission('integration', 'read')
  async listProviderChecks(@Param('providerSlug') providerSlug: string) {
    const manifest = getManifest(providerSlug);
    if (!manifest) {
      throw new HttpException(
        `Provider ${providerSlug} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    return {
      providerSlug,
      providerName: manifest.name,
      checks: getAvailableChecks(manifest),
    };
  }

  /**
   * List available checks for a connection
   */
  @Get('connections/:connectionId')
  @ApiOperation({
    summary: "List a connection's checks",
    description:
      'The checks available on a live connection, including which ones still need a variable set before they can run.',
  })
  @RequirePermission('integration', 'read')
  async listConnectionChecks(
    @Param('connectionId') connectionId: string,
    @OrganizationId() organizationId: string,
  ) {
    const connection = await this.connectionRepository.findById(connectionId);
    if (!connection) {
      throw new HttpException('Connection not found', HttpStatus.NOT_FOUND);
    }

    if (connection.organizationId !== organizationId) {
      // Same 404 as a missing connection: confirming a connection exists in
      // another tenant is itself a disclosure.
      throw new HttpException('Connection not found', HttpStatus.NOT_FOUND);
    }

    const provider = await this.providerRepository.findById(
      connection.providerId,
    );
    if (!provider) {
      throw new HttpException('Provider not found', HttpStatus.NOT_FOUND);
    }

    const manifest = getManifest(provider.slug);
    if (!manifest) {
      throw new HttpException(
        `Manifest for ${provider.slug} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    return {
      connectionId,
      providerSlug: provider.slug,
      providerName: manifest.name,
      connectionStatus: connection.status,
      checks: getAvailableChecks(manifest),
    };
  }

  /**
   * The latest check run for a connection, with its results.
   *
   * Until this existed there was nowhere in the product for a customer to see
   * what their own integration found: run history was exposed only on the
   * platform-admin dynamic-integrations controller. The checks ran, stored 70
   * findings, and showed the customer nothing.
   */
  @Get('connections/:connectionId/results')
  @ApiOperation({
    summary: 'Latest check results',
    description:
      'The most recent check run for a connection and the result of every check in it. This is where a customer sees whether an integration is actually proving anything.',
  })
  @RequirePermission('integration', 'read')
  async getConnectionResults(
    @Param('connectionId') connectionId: string,
    @OrganizationId() organizationId: string,
  ) {
    const connection = await this.connectionRepository.findById(connectionId);
    if (!connection) {
      throw new HttpException('Connection not found', HttpStatus.NOT_FOUND);
    }
    if (connection.organizationId !== organizationId) {
      throw new HttpException('Connection not found', HttpStatus.NOT_FOUND);
    }

    const run = await db.integrationCheckRun.findFirst({
      where: { connectionId, completedAt: { not: null } },
      orderBy: { completedAt: 'desc' },
      include: {
        results: {
          orderBy: [{ passed: 'asc' }, { severity: 'desc' }],
          take: 200,
        },
      },
    });

    if (!run) return { lastRun: null, results: [] };

    return {
      lastRun: {
        id: run.id,
        status: run.status,
        checkName: run.checkName,
        startedAt: run.startedAt,
        completedAt: run.completedAt,
        durationMs: run.durationMs,
        totalChecked: run.totalChecked,
        passedCount: run.passedCount,
        failedCount: run.failedCount,
        errorMessage: run.errorMessage,
        // The interpreter records every path it called, every item it skipped
        // and why. Those logs were stored and never exposed, so a failing check
        // showed "execution_error" and nothing about the cause. Capped: a run
        // over 200 zones produces thousands of lines.
        logs: Array.isArray(run.logs)
          ? (run.logs as unknown[]).slice(-300)
          : [],
      },
      // Findings first: a customer opening this wants the work list, not the
      // list of things that are already fine.
      results: run.results.map((r) => ({
        id: r.id,
        passed: r.passed,
        title: r.title,
        description: r.description,
        resourceType: r.resourceType,
        resourceId: r.resourceId,
        severity: r.severity,
        remediation: r.remediation,
      })),
    };
  }

  /**
   * Run checks for a connection
   */
  @Post('connections/:connectionId/run')
  @ApiOperation({
    summary: 'Run every check on a connection',
    description:
      "Queue a run of all the connection's checks. Pass async=true to return immediately and poll for the result instead of holding the request open.",
  })
  @RequirePermission('integration', 'update')
  async runConnectionChecks(
    @Param('connectionId') connectionId: string,
    @OrganizationId() organizationId: string,
    @Body() body: RunChecksDto,
  ) {
    const connection = await this.connectionRepository.findById(connectionId);
    if (!connection) {
      throw new HttpException('Connection not found', HttpStatus.NOT_FOUND);
    }

    if (connection.organizationId !== organizationId) {
      // Same 404 as a missing connection: confirming a connection exists in
      // another tenant is itself a disclosure.
      throw new HttpException('Connection not found', HttpStatus.NOT_FOUND);
    }

    if (connection.status !== 'active') {
      throw new HttpException(
        `Connection is not active (status: ${connection.status})`,
        HttpStatus.BAD_REQUEST,
      );
    }

    // Long connections take minutes: 36 Cloudflare zones is ~50 seconds of
    // per-zone fetches, and a customer with 200 zones would exceed any browser
    // or proxy timeout. Hand the work to Trigger.dev and return immediately;
    // the caller polls /results. The synchronous path stays for callers that
    // genuinely want to block.
    if (body?.async) {
      const provider = await this.providerRepository.findById(
        connection.providerId,
      );
      if (!provider) {
        throw new HttpException('Provider not found', HttpStatus.NOT_FOUND);
      }

      const handle = await tasks.trigger('run-connection-checks', {
        connectionId,
        organizationId,
        providerSlug: provider.slug,
      });

      this.logger.log(
        `Queued checks for ${provider.slug} connection ${connectionId} as ${handle.id}`,
      );
      return {
        queued: true,
        taskRunId: handle.id,
        providerSlug: provider.slug,
      };
    }

    const provider = await this.providerRepository.findById(
      connection.providerId,
    );
    if (!provider) {
      throw new HttpException('Provider not found', HttpStatus.NOT_FOUND);
    }

    const manifest = getManifest(provider.slug);
    if (!manifest) {
      throw new HttpException(
        `Manifest for ${provider.slug} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    if (!manifest.checks || manifest.checks.length === 0) {
      throw new HttpException(
        `No checks defined for ${provider.slug}`,
        HttpStatus.BAD_REQUEST,
      );
    }

    // Get decrypted credentials
    const credentials =
      await this.credentialVaultService.getDecryptedCredentials(connectionId);

    if (!credentials) {
      throw new HttpException(
        'No credentials found for connection',
        HttpStatus.BAD_REQUEST,
      );
    }

    // Validate credentials based on auth type
    if (manifest.auth.type === 'oauth2' && !credentials.access_token) {
      throw new HttpException(
        'No valid OAuth credentials found. Please reconnect.',
        HttpStatus.BAD_REQUEST,
      );
    }

    if (manifest.auth.type === 'api_key') {
      const apiKeyField = manifest.auth.config.name;
      if (!credentials[apiKeyField] && !credentials.api_key) {
        throw new HttpException(
          'API key not found. Please reconnect the integration.',
          HttpStatus.BAD_REQUEST,
        );
      }
    }

    if (manifest.auth.type === 'basic') {
      const usernameField = manifest.auth.config.usernameField || 'username';
      const passwordField = manifest.auth.config.passwordField || 'password';
      if (!credentials[usernameField] || !credentials[passwordField]) {
        throw new HttpException(
          'Username and password required. Please reconnect the integration.',
          HttpStatus.BAD_REQUEST,
        );
      }
    }

    if (
      manifest.auth.type === 'custom' &&
      Object.keys(credentials).length === 0
    ) {
      throw new HttpException(
        'No valid credentials found for custom integration',
        HttpStatus.BAD_REQUEST,
      );
    }

    // Get user-configured variables
    const variables =
      (connection.variables as Record<
        string,
        string | number | boolean | string[] | undefined
      >) || {};

    this.logger.log(
      `Running checks for connection ${connectionId} (${provider.slug})${body.checkId ? ` - check: ${body.checkId}` : ''}`,
    );

    // Create a check run record
    const checkRun = await this.checkRunRepository.create({
      connectionId,
      checkId: body.checkId || 'all',
      checkName: body.checkId || 'All Checks',
    });

    // Renew the access token when a check hits 401 mid-run.
    //
    // This path had no refresh hook at all, so a connection whose token had
    // expired simply failed — for Microsoft Graph that is one hour after
    // connecting. The per-task run path (task-integrations.controller) has
    // carried the same hook for a while; this is the connection-wide run
    // catching up.
    let onTokenRefresh: (() => Promise<string | null>) | undefined;
    if (manifest.auth.type === 'oauth2' && manifest.auth.config.supportsRefreshToken !== false) {
      const oauthConfig = manifest.auth.config;
      const oauthCredentials = await this.oauthCredentialsService.getCredentials(
        provider.slug,
        connection.organizationId,
      );

      if (oauthCredentials) {
        onTokenRefresh = async () =>
          this.credentialVaultService.refreshOAuthTokens(connectionId, {
            tokenUrl: oauthConfig.tokenUrl,
            refreshUrl: oauthConfig.refreshUrl,
            clientId: oauthCredentials.clientId,
            clientSecret: oauthCredentials.clientSecret,
            clientAuthMethod: oauthConfig.clientAuthMethod,
          });
      }
    }

    try {
      // Run checks
      const accessToken = getStringValue(credentials.access_token);
      const stringCredentials = toStringCredentials(credentials);
      const result = await runAllChecks({
        manifest,
        accessToken,
        credentials: stringCredentials,
        variables,
        connectionId,
        organizationId: connection.organizationId,
        checkId: body.checkId,
        onTokenRefresh,
        logger: {
          info: (msg, data) => this.logger.log(msg, data),
          warn: (msg, data) => this.logger.warn(msg, data),
          error: (msg, data) => this.logger.error(msg, data),
        },
      });

      this.logger.log(
        `Checks completed for ${connectionId}: ${result.totalFindings} findings, ${result.totalPassing} passing`,
      );

      // Store all results (findings and passing)
      const resultsToStore = result.results.flatMap((checkResult) => [
        ...checkResult.result.findings.map((finding) => ({
          checkRunId: checkRun.id,
          passed: false,
          title: finding.title,
          description: finding.description || '',
          resourceType: finding.resourceType,
          resourceId: finding.resourceId,
          severity: finding.severity,
          remediation: finding.remediation,
          evidence: JSON.parse(JSON.stringify(finding.evidence || {})),
        })),
        ...checkResult.result.passingResults.map((passing) => ({
          checkRunId: checkRun.id,
          passed: true,
          title: passing.title,
          description: passing.description || '',
          resourceType: passing.resourceType,
          resourceId: passing.resourceId,
          severity: 'info' as const,
          remediation: undefined,
          evidence: JSON.parse(JSON.stringify(passing.evidence || {})),
        })),
      ]);

      if (resultsToStore.length > 0) {
        await this.checkRunRepository.addResults(resultsToStore);
      }

      // Update the check run status. Counting findings alone would store a run
      // where every check threw, or observed nothing, as `success`.
      const startTime = checkRun.startedAt?.getTime() || Date.now();
      const runStatus = decideAggregateRunStatus({
        statuses: result.results.map((r) => r.status as CheckResultStatus),
        isDynamic: findingsRequireReview(provider.slug),
      });
      await this.checkRunRepository.complete(checkRun.id, {
        status: runStatus,
        failureClass:
          runStatus === 'inconclusive'
            ? 'execution_error'
            : runStatus === 'failed'
              ? 'finding'
              : null,
        durationMs: Date.now() - startTime,
        totalChecked: result.results.length,
        passedCount: result.totalPassing,
        failedCount: result.totalFindings,
      });

      return {
        connectionId,
        providerSlug: provider.slug,
        checkRunId: checkRun.id,
        ...result,
      };
    } catch (error) {
      // Mark the check run as failed
      // Our side failed, not the customer's. Hold it rather than turning their
      // compliance red on our exception.
      const startTime = checkRun.startedAt?.getTime() || Date.now();
      await this.checkRunRepository.complete(checkRun.id, {
        status: 'inconclusive',
        failureClass: 'execution_error',
        durationMs: Date.now() - startTime,
        totalChecked: 0,
        passedCount: 0,
        failedCount: 0,
        errorMessage: error instanceof Error ? error.message : String(error),
      });

      this.logger.error(`Check execution failed: ${error}`);
      throw new HttpException(
        `Check execution failed: ${error instanceof Error ? error.message : String(error)}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Run a specific check for a connection
   */
  @Post('connections/:connectionId/run/:checkId')
  @ApiOperation({
    summary: 'Run one check',
    description: 'Queue a single check on a connection and store its result.',
  })
  @RequirePermission('integration', 'update')
  async runSingleCheck(
    @Param('connectionId') connectionId: string,
    @Param('checkId') checkId: string,
    @OrganizationId() organizationId: string,
  ) {
    // Delegates to runConnectionChecks, which performs the ownership check.
    return this.runConnectionChecks(connectionId, organizationId, { checkId });
  }
}
