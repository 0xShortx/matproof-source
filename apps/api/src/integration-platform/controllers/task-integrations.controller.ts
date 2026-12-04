import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  HttpException,
  HttpStatus,
  Logger,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { HybridAuthGuard } from '../../auth/hybrid-auth.guard';
import { PermissionGuard } from '../../auth/permission.guard';
import { RequirePermission } from '../../auth/require-permission.decorator';
import { OrganizationId } from '../../auth/auth-context.decorator';
import {
  getActiveManifests,
  getManifest,
  findingsRequireReview,
  runAllChecks,
  type CheckRunResult,
} from '@matproof/integration-platform';
import { ConnectionRepository } from '../repositories/connection.repository';
import { ProviderRepository } from '../repositories/provider.repository';
import { CheckRunRepository } from '../repositories/check-run.repository';
import { CredentialVaultService } from '../services/credential-vault.service';
import { OAuthCredentialsService } from '../services/oauth-credentials.service';
import { TaskIntegrationChecksService } from '../services/task-integration-checks.service';
import { getStringValue, toStringCredentials } from '../utils/credential-utils';
import { isCheckDisabledForTask } from '../utils/disabled-task-checks';
import {
  classifyFailure,
  decideRunStatus,
  decideTaskStatus,
  type CheckResultStatus,
} from '../utils/task-check-evaluation';
import { db } from '@db';
import type { Prisma } from '@db';

interface TaskIntegrationCheck {
  integrationId: string;
  integrationName: string;
  integrationLogoUrl: string;
  checkId: string;
  checkName: string;
  checkDescription: string;
  isConnected: boolean;
  /** True when the check has been manually disconnected from this task. */
  isDisabledForTask: boolean;
  needsConfiguration: boolean;
  connectionId?: string;
  connectionStatus?: string;
  lastRunAt?: Date;
  lastRunStatus?: 'success' | 'failed' | 'error';
  lastRunFindings?: number;
  lastRunPassing?: number;
  /** For OAuth providers: whether platform/org admin has configured credentials */
  authType: 'oauth2' | 'custom' | 'api_key' | 'basic' | 'jwt';
  oauthConfigured?: boolean;
}

interface RunCheckForTaskDto {
  connectionId: string;
  checkId: string;
}

interface ToggleCheckForTaskDto {
  connectionId: string;
  checkId: string;
}

@Controller({ path: 'integrations/tasks', version: '1' })
@ApiTags('Integrations')
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
export class TaskIntegrationsController {
  private readonly logger = new Logger(TaskIntegrationsController.name);

  constructor(
    private readonly connectionRepository: ConnectionRepository,
    private readonly providerRepository: ProviderRepository,
    private readonly checkRunRepository: CheckRunRepository,
    private readonly credentialVaultService: CredentialVaultService,
    private readonly oauthCredentialsService: OAuthCredentialsService,
    private readonly taskIntegrationChecksService: TaskIntegrationChecksService,
  ) {}

  /**
   * Get all integration checks that can auto-complete a specific task template.
   * When a specific `taskId` is also provided, per-task disable state is
   * resolved from the matching connection's metadata so the UI can show
   * which checks have been manually disconnected from that task.
   */
  @Get('template/:templateId/checks')
  @ApiOperation({
    summary: 'List checks for a task template',
    description:
      'Which integration checks can satisfy this task template, whether a connection exists for each, and whether any still need configuration.',
  })
  @RequirePermission('integration', 'read')
  async getChecksForTaskTemplate(
    @Param('templateId') templateId: string,
    @OrganizationId() organizationId: string,
    taskIdForDisableState?: string,
  ): Promise<{ checks: TaskIntegrationCheck[] }> {
    const manifests = getActiveManifests();
    const checks: TaskIntegrationCheck[] = [];

    // Get all connections for this org with provider info
    const connectionsRaw =
      await this.connectionRepository.findByOrganization(organizationId);

    // Cast to include provider relation
    const connections = connectionsRaw as Array<
      (typeof connectionsRaw)[0] & { provider?: { slug: string } }
    >;

    for (const manifest of manifests) {
      if (!manifest.checks) continue;

      for (const check of manifest.checks) {
        // Check if this check maps to the requested task template
        if (check.taskMapping === templateId) {
          // Find if there's a connection for this integration
          const connection = connections.find(
            (c) => c.provider?.slug === manifest.id,
          );

          // Check if required variables are configured
          let needsConfiguration = false;
          if (connection && connection.status === 'active' && check.variables) {
            const connectionVars =
              (connection.variables as Record<string, unknown>) || {};
            for (const variable of check.variables) {
              if (variable.required) {
                const value = connectionVars[variable.id];
                if (
                  value === undefined ||
                  value === null ||
                  value === '' ||
                  (Array.isArray(value) && value.length === 0)
                ) {
                  needsConfiguration = true;
                  break;
                }
              }
            }
          }

          // Check if OAuth is configured for OAuth providers
          let oauthConfigured: boolean | undefined;
          if (manifest.auth.type === 'oauth2') {
            const availability =
              await this.oauthCredentialsService.checkAvailability(
                manifest.id,
                organizationId,
              );
            oauthConfigured = availability.available;
          }

          const isDisabledForTask =
            !!taskIdForDisableState &&
            !!connection &&
            isCheckDisabledForTask(
              connection.metadata,
              taskIdForDisableState,
              check.id,
            );

          checks.push({
            integrationId: manifest.id,
            integrationName: manifest.name,
            integrationLogoUrl: manifest.logoUrl,
            checkId: check.id,
            checkName: check.name,
            checkDescription: check.description,
            isConnected: !!connection && connection.status === 'active',
            isDisabledForTask,
            needsConfiguration,
            connectionId: connection?.id,
            connectionStatus: connection?.status,
            authType: manifest.auth.type,
            oauthConfigured,
          });
        }
      }
    }

    return { checks };
  }

  /**
   * Get integration checks for a specific task (by task ID)
   */
  @Get(':taskId/checks')
  @ApiOperation({
    summary: 'List checks for a task',
    description:
      'The integration checks attached to one task, including any that have been disconnected from it.',
  })
  @RequirePermission('integration', 'read')
  async getChecksForTask(
    @Param('taskId') taskId: string,
    @OrganizationId() organizationId: string,
  ): Promise<{
    checks: TaskIntegrationCheck[];
    task: { id: string; title: string; templateId: string | null };
  }> {
    // Get the task to find its template ID
    const task = await db.task.findUnique({
      where: { id: taskId, organizationId },
      select: { id: true, title: true, taskTemplateId: true },
    });

    if (!task) {
      throw new HttpException('Task not found', HttpStatus.NOT_FOUND);
    }

    if (!task.taskTemplateId) {
      return {
        checks: [],
        task: { id: task.id, title: task.title, templateId: null },
      };
    }

    // Get checks for this template, annotated with per-task disable state
    const { checks } = await this.getChecksForTaskTemplate(
      task.taskTemplateId,
      organizationId,
      task.id,
    );

    return {
      checks,
      task: { id: task.id, title: task.title, templateId: task.taskTemplateId },
    };
  }

  /**
   * Run a specific check for a task and store results
   */
  @Post(':taskId/run-check')
  @ApiOperation({
    summary: 'Run a check for a task',
    description:
      'Run one integration check and store the result against the task as evidence.',
  })
  @RequirePermission('integration', 'update')
  async runCheckForTask(
    @Param('taskId') taskId: string,
    @OrganizationId() organizationId: string,
    @Body() body: RunCheckForTaskDto,
  ): Promise<{
    success: boolean;
    result?: CheckRunResult;
    error?: string;
    checkRunId?: string;
    taskStatus?: string | null;
  }> {
    const { connectionId, checkId } = body;

    // Verify task exists
    const task = await db.task.findUnique({
      where: { id: taskId, organizationId },
    });

    if (!task) {
      throw new HttpException('Task not found', HttpStatus.NOT_FOUND);
    }

    // Get connection
    const connection = await this.connectionRepository.findById(connectionId);
    if (!connection || connection.organizationId !== organizationId) {
      throw new HttpException('Connection not found', HttpStatus.NOT_FOUND);
    }

    if (connection.status !== 'active') {
      throw new HttpException(
        'Connection is not active',
        HttpStatus.BAD_REQUEST,
      );
    }

    // Reject runs for checks that have been disconnected from this task.
    if (isCheckDisabledForTask(connection.metadata, taskId, checkId)) {
      throw new HttpException(
        'This check is disconnected from the task. Reconnect it before running.',
        HttpStatus.BAD_REQUEST,
      );
    }

    // Get provider and manifest
    const provider = await this.providerRepository.findById(
      connection.providerId,
    );
    if (!provider) {
      throw new HttpException('Provider not found', HttpStatus.NOT_FOUND);
    }

    const manifest = getManifest(provider.slug);
    if (!manifest) {
      throw new HttpException('Manifest not found', HttpStatus.NOT_FOUND);
    }

    // Get credentials
    const credentials =
      await this.credentialVaultService.getDecryptedCredentials(connectionId);

    // Validate credentials based on auth type
    if (!credentials) {
      throw new HttpException(
        'No credentials found for connection',
        HttpStatus.BAD_REQUEST,
      );
    }

    // For OAuth, require access_token. For custom auth (like AWS), check for required fields
    if (manifest.auth.type === 'oauth2' && !credentials.access_token) {
      throw new HttpException(
        'No valid OAuth credentials found. Please reconnect.',
        HttpStatus.BAD_REQUEST,
      );
    }

    // For custom auth, the credentials are the form field values directly
    if (
      manifest.auth.type === 'custom' &&
      Object.keys(credentials).length === 0
    ) {
      throw new HttpException(
        'No valid credentials found for custom integration',
        HttpStatus.BAD_REQUEST,
      );
    }

    const variables =
      (connection.variables as Record<
        string,
        string | number | boolean | string[] | undefined
      >) || {};

    // Find the check definition to get the name
    const checkDef = manifest.checks?.find((c) => c.id === checkId);
    if (!checkDef) {
      throw new HttpException(
        `Check ${checkId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    // Build token refresh callback for OAuth integrations that support it
    let onTokenRefresh: (() => Promise<string | null>) | undefined;
    if (manifest.auth.type === 'oauth2') {
      const oauthConfig = manifest.auth.config;

      // Only set up refresh callback if provider supports refresh tokens
      const supportsRefresh = oauthConfig.supportsRefreshToken !== false;

      if (supportsRefresh) {
        const oauthCredentials =
          await this.oauthCredentialsService.getCredentials(
            provider.slug,
            organizationId,
          );

        if (oauthCredentials) {
          onTokenRefresh = async () => {
            return this.credentialVaultService.refreshOAuthTokens(
              connectionId,
              {
                tokenUrl: oauthConfig.tokenUrl,
                refreshUrl: oauthConfig.refreshUrl,
                clientId: oauthCredentials.clientId,
                clientSecret: oauthCredentials.clientSecret,
                clientAuthMethod: oauthConfig.clientAuthMethod,
              },
            );
          };
        }
      }
    }

    // Create check run record
    const checkRun = await this.checkRunRepository.create({
      connectionId,
      taskId,
      checkId,
      checkName: checkDef.name,
    });

    try {
      // Run the specific check
      const accessToken = getStringValue(credentials.access_token);
      const stringCredentials = toStringCredentials(credentials);
      const result = await runAllChecks({
        manifest,
        accessToken,
        credentials: stringCredentials,
        variables,
        connectionId,
        organizationId,
        checkId, // Only run this specific check
        onTokenRefresh,
        logger: {
          info: (msg, data) => this.logger.log(msg, data),
          warn: (msg, data) => this.logger.warn(msg, data),
          error: (msg, data) => this.logger.error(msg, data),
        },
      });

      const checkResult = result.results[0];

      if (!checkResult) {
        // A check missing from the manifest is our bug or a stale row, never a
        // customer compliance failure.
        await this.checkRunRepository.complete(checkRun.id, {
          status: 'inconclusive',
          failureClass: 'execution_error',
          durationMs: 0,
          totalChecked: 0,
          passedCount: 0,
          failedCount: 0,
          errorMessage: 'Check not found in manifest',
        });
        return { success: false, error: 'Check not found' };
      }

      // Store individual results
      const resultsToStore = [
        // Passing results
        ...checkResult.result.passingResults.map((r) => ({
          checkRunId: checkRun.id,
          passed: true,
          resourceType: r.resourceType,
          resourceId: r.resourceId,
          title: r.title,
          description: r.description,
          evidence: r.evidence as Prisma.InputJsonValue,
        })),
        // Findings (failures)
        ...checkResult.result.findings.map((f) => ({
          checkRunId: checkRun.id,
          passed: false,
          resourceType: f.resourceType,
          resourceId: f.resourceId,
          title: f.title,
          description: f.description,
          severity: f.severity as
            | 'info'
            | 'low'
            | 'medium'
            | 'high'
            | 'critical',
          remediation: f.remediation,
          evidence: f.evidence as Prisma.InputJsonValue,
        })),
      ];

      if (resultsToStore.length > 0) {
        await this.checkRunRepository.addResults(resultsToStore);
      }

      // Self-heal classification (shared with the scheduled Trigger path): an
      // execution error (`error`) is HELD as `inconclusive` (our-side, hidden
      // from the customer) instead of stored as a false `failed`. A real
      // finding (`failed`) still shows red.
      const resultStatus = checkResult.status as CheckResultStatus;
      const runStatus = decideRunStatus({
        resultStatus,
        isDynamic: findingsRequireReview(provider.slug),
      });
      const isHeld = runStatus === 'inconclusive';

      // Complete the check run
      await this.checkRunRepository.complete(checkRun.id, {
        status: runStatus,
        failureClass: classifyFailure(resultStatus),
        durationMs: checkResult.durationMs,
        totalChecked:
          checkResult.result.summary?.totalChecked ||
          checkResult.result.passingResults.length +
            checkResult.result.findings.length,
        passedCount: checkResult.result.passingResults.length,
        // Held runs report 0 confirmed failures (nothing shown to the customer).
        failedCount: isHeld ? 0 : checkResult.result.findings.length,
        errorMessage: checkResult.error,
        logs: JSON.parse(
          JSON.stringify(checkResult.result.logs),
        ) as Prisma.InputJsonValue,
      });

      this.logger.log(
        `Check ${checkId} for task ${taskId}: ${runStatus} - ${checkResult.result.findings.length} findings, ${checkResult.result.passingResults.length} passing`,
      );

      // Update task status based on check results. A held run leaves the task
      // UNCHANGED (not done, not failed) so an our-side breakage never shows as
      // a false red and is never hidden behind a green "done".
      const hasFindings = checkResult.result.findings.length > 0;
      const hasPassing = checkResult.result.passingResults.length > 0;
      const newStatus = decideTaskStatus({
        effectiveFailures: runStatus === 'failed' ? 1 : 0,
        held: isHeld ? 1 : 0,
        evaluated: !isHeld && (hasPassing || hasFindings),
      });

      if (newStatus) {
        // Only update review date if transitioning to done from a different status
        const isTransitioningToDone =
          newStatus === 'done' && task.status !== 'done';

        // Calculate next review date based on frequency
        let reviewDate: Date | undefined;
        if (isTransitioningToDone && task.frequency) {
          reviewDate = new Date();
          switch (task.frequency) {
            case 'monthly':
              reviewDate.setMonth(reviewDate.getMonth() + 1);
              break;
            case 'quarterly':
              reviewDate.setMonth(reviewDate.getMonth() + 3);
              break;
            case 'yearly':
              reviewDate.setFullYear(reviewDate.getFullYear() + 1);
              break;
          }
        }

        await db.task.update({
          where: { id: taskId },
          data: {
            status: newStatus,
            ...(reviewDate ? { reviewDate } : {}),
          },
        });
        this.logger.log(
          `Updated task ${taskId} status to ${newStatus}${reviewDate ? `, next review: ${reviewDate.toISOString()}` : ''}`,
        );
      }

      return {
        success: true,
        result: checkResult,
        checkRunId: checkRun.id,
        taskStatus: newStatus,
      };
    } catch (error) {
      // Hold our own exception rather than turning the customer's task red on it.
      await this.checkRunRepository.complete(checkRun.id, {
        status: 'inconclusive',
        failureClass: 'execution_error',
        durationMs: Date.now() - checkRun.startedAt!.getTime(),
        totalChecked: 0,
        passedCount: 0,
        failedCount: 0,
        errorMessage: error instanceof Error ? error.message : String(error),
      });

      this.logger.error(`Failed to run check: ${error}`);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        checkRunId: checkRun.id,
      };
    }
  }

  /**
   * Disconnect a single integration check from a specific task.
   * Does not affect the connection itself or any other task that uses the
   * same check. Scheduled runs, manual runs, and the task detail UI will all
   * skip this (task, check) pair until it is reconnected.
   */
  @Post(':taskId/checks/disconnect')
  @ApiOperation({
    summary: 'Disconnect a check from a task',
    description:
      'Stop one integration check from feeding this task. The connection itself and every other task using the check are untouched.',
  })
  @RequirePermission('integration', 'update')
  async disconnectCheckFromTask(
    @Param('taskId') taskId: string,
    @OrganizationId() organizationId: string,
    @Body() body: ToggleCheckForTaskDto,
  ): Promise<{ success: true; disabled: true }> {
    await this.taskIntegrationChecksService.disconnectCheckFromTask({
      taskId,
      connectionId: body.connectionId,
      checkId: body.checkId,
      organizationId,
    });
    return { success: true, disabled: true };
  }

  /**
   * Re-enable a previously disconnected integration check for a specific
   * task. Inverse of the disconnect endpoint.
   */
  @Post(':taskId/checks/reconnect')
  @ApiOperation({
    summary: 'Reconnect a check to a task',
    description: 'Undo a disconnect and let the check feed this task again.',
  })
  @RequirePermission('integration', 'update')
  async reconnectCheckToTask(
    @Param('taskId') taskId: string,
    @OrganizationId() organizationId: string,
    @Body() body: ToggleCheckForTaskDto,
  ): Promise<{ success: true; disabled: false }> {
    await this.taskIntegrationChecksService.reconnectCheckToTask({
      taskId,
      connectionId: body.connectionId,
      checkId: body.checkId,
      organizationId,
    });
    return { success: true, disabled: false };
  }

  /**
   * Get check run history for a task
   */
  @Get(':taskId/runs')
  @ApiOperation({
    summary: 'Check run history for a task',
    description:
      'Past runs of the integration checks attached to a task, newest first. This is the audit trail behind an automated task.',
  })
  @RequirePermission('integration', 'read')
  async getTaskCheckRuns(
    @Param('taskId') taskId: string,
    @Query('limit') limit?: string,
  ) {
    const runs = await this.checkRunRepository.findByTask(
      taskId,
      limit ? parseInt(limit, 10) : 10,
    );

    return {
      runs: runs.map((run) => ({
        id: run.id,
        checkId: run.checkId,
        checkName: run.checkName,
        status: run.status,
        startedAt: run.startedAt,
        completedAt: run.completedAt,
        durationMs: run.durationMs,
        totalChecked: run.totalChecked,
        passedCount: run.passedCount,
        failedCount: run.failedCount,
        errorMessage: run.errorMessage,
        logs: run.logs,
        provider: {
          slug: (run.connection as any).provider?.slug,
          name: (run.connection as any).provider?.name,
        },
        results: run.results.map((r) => ({
          id: r.id,
          passed: r.passed,
          resourceType: r.resourceType,
          resourceId: r.resourceId,
          title: r.title,
          description: r.description,
          severity: r.severity,
          remediation: r.remediation,
          evidence: r.evidence,
          collectedAt: r.collectedAt,
        })),
        createdAt: run.createdAt,
      })),
    };
  }
}
