import {
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Logger,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { db } from '@matproof/db';
import { Prisma } from '@prisma/client';
import {
  getManifest,
  interpretDeclarativeSync,
  interpretDeclarativeDeviceSync,
  registry,
  createCheckContext,
  type SyncDefinition,
} from '@matproof/integration-platform';
import { HybridAuthGuard } from '../../auth/hybrid-auth.guard';
import { PermissionGuard } from '../../auth/permission.guard';
import { RequirePermission } from '../../auth/require-permission.decorator';
import { OrganizationId } from '../../auth/auth-context.decorator';
import { ConnectionRepository } from '../repositories/connection.repository';
import { CheckRunRepository } from '../repositories/check-run.repository';
import { DynamicIntegrationRepository } from '../repositories/dynamic-integration.repository';
import { CredentialVaultService } from '../services/credential-vault.service';
import { OAuthCredentialsService } from '../services/oauth-credentials.service';
import { GenericEmployeeSyncService } from '../services/generic-employee-sync.service';
import { GenericDeviceSyncService } from '../services/generic-device-sync.service';
import { resolveSyncEmployeeFilter } from '../services/sync-employee-filter';
import { decideSyncRunStatus } from '../utils/task-check-evaluation';

/**
 * Employee and device sync for DB-backed (dynamic) integrations.
 *
 * Upstream keeps these three endpoints at the bottom of sync.controller.ts. Ours
 * has diverged from theirs by hundreds of lines of per-provider sync logic, so the
 * dynamic endpoints live in their own controller here. Same routes, same
 * behaviour, and the working per-provider syncs stay untouched.
 *
 * A dynamic integration syncs by running its syncDefinition (or
 * deviceSyncDefinition) through the DSL interpreter and handing the resulting
 * rows to the generic sync services.
 */
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@ApiTags('Integrations')
@Controller({ path: 'integrations/sync', version: '1' })
export class DynamicSyncController {
  private readonly logger = new Logger(DynamicSyncController.name);

  constructor(
    private readonly connectionRepository: ConnectionRepository,
    private readonly checkRunRepo: CheckRunRepository,
    private readonly dynamicIntegrationRepo: DynamicIntegrationRepository,
    private readonly credentialVaultService: CredentialVaultService,
    private readonly oauthCredentialsService: OAuthCredentialsService,
    private readonly genericSyncService: GenericEmployeeSyncService,
    private readonly genericDeviceSyncService: GenericDeviceSyncService,
  ) {}


  // ============================================================================
  // Dynamic sync endpoints (for dynamic integrations with syncDefinition)
  // ============================================================================

  /**
   * Get all providers that support employee sync (both code-based and dynamic).
   * Used by the frontend to render the provider selector dynamically.
   */
  @Get('available-providers')
  @ApiOperation({ summary: 'List sync providers available to the org' })
  @RequirePermission('integration', 'read')
  async getAvailableSyncProviders(
    @OrganizationId() organizationId: string,
    @Query('syncType') syncType?: 'employee' | 'device',
  ) {
    const capability = syncType === 'device' ? 'device_sync' : 'sync';
    const allManifests = registry.getActiveManifests();
    const syncProviders = allManifests.filter((m) =>
      m.capabilities?.includes(capability),
    );

    // One batched query for every provider's connections (newest first), then
    // resolve per-provider status in memory — avoids N (to 2N) point lookups.
    const orgConnections = await db.integrationConnection.findMany({
      where: {
        organizationId,
        provider: { slug: { in: syncProviders.map((m) => m.id) } },
      },
      select: {
        id: true,
        status: true,
        lastSyncAt: true,
        nextSyncAt: true,
        provider: { select: { slug: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
    const connectionsBySlug = new Map<string, typeof orgConnections>();
    for (const conn of orgConnections) {
      const slug = conn.provider.slug;
      const list = connectionsBySlug.get(slug);
      if (list) list.push(conn);
      else connectionsBySlug.set(slug, [conn]);
    }

    const results = syncProviders.map((m) => {
      const conns = connectionsBySlug.get(m.id) ?? [];
      const connection = conns.find((c) => c.status === 'active');
      // No active connection: surface a broken (errored) one so the UI can
      // prompt a reconnect instead of silently hiding sync for the provider.
      // Multiple rows can exist per (org, provider) — reconnects create new
      // rows — so the LATEST row decides: a newer 'disconnected' row means
      // the user chose to disconnect, and a stale older 'error' row must
      // not resurface a reconnect hint.
      const latestConnection = connection ? null : (conns[0] ?? null);
      return {
        slug: m.id,
        name: m.name,
        logoUrl: m.logoUrl,
        connected: !!connection,
        connectionStatus: connection
          ? ('active' as const)
          : latestConnection?.status === 'error'
            ? ('error' as const)
            : null,
        connectionId: connection?.id ?? null,
        lastSyncAt: connection?.lastSyncAt?.toISOString() ?? null,
        nextSyncAt: connection?.nextSyncAt?.toISOString() ?? null,
      };
    });

    return { providers: results };
  }

  /**
   * Generic sync endpoint for dynamic integrations.
   * Runs the syncDefinition (DSL/code steps) and processes the resulting employees.
   *
   * NOTE: This route uses :providerSlug param. NestJS matches routes in order,
   * so the hardcoded routes above (google-workspace/employees, etc.) take priority.
   * This only matches for slugs that don't match the 4 built-in providers.
   */
  @Post('dynamic/:providerSlug/employees')
  @ApiOperation({ summary: 'Sync employees for a dynamic provider' })
  @RequirePermission('integration', 'update')
  async syncDynamicProviderEmployees(
    @OrganizationId() organizationId: string,
    @Param('providerSlug') providerSlug: string,
    @Query('connectionId') connectionId: string,
  ) {
    if (!connectionId) {
      throw new HttpException(
        'connectionId is required',
        HttpStatus.BAD_REQUEST,
      );
    }

    this.logger.log(
      `[DynamicSync] Starting sync for provider="${providerSlug}" connection="${connectionId}" org="${organizationId}"`,
    );

    // 1. Validate connection
    const connection = await this.connectionRepository.findById(connectionId);
    if (!connection || connection.organizationId !== organizationId) {
      throw new HttpException('Connection not found', HttpStatus.NOT_FOUND);
    }

    // 2. Get manifest from registry — must have 'sync' capability
    const manifest = getManifest(providerSlug);
    if (!manifest) {
      throw new HttpException(
        `Integration "${providerSlug}" not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    if (!manifest.capabilities?.includes('sync')) {
      throw new HttpException(
        `Integration "${providerSlug}" does not support sync`,
        HttpStatus.BAD_REQUEST,
      );
    }

    // 3. Get dynamic integration — must have syncDefinition
    const dynamicIntegration =
      await this.dynamicIntegrationRepo.findBySlug(providerSlug);
    if (!dynamicIntegration?.syncDefinition) {
      throw new HttpException(
        `Integration "${providerSlug}" has no sync definition`,
        HttpStatus.BAD_REQUEST,
      );
    }

    // 4. Get & refresh credentials
    let credentials =
      await this.credentialVaultService.getDecryptedCredentials(connectionId);
    if (!credentials) {
      throw new HttpException(
        'No valid credentials found. Please reconnect the integration.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    // Try to refresh OAuth token if applicable
    if (manifest.auth.type === 'oauth2' && credentials.refresh_token) {
      const oauthConfig = manifest.auth.config;
      try {
        const oauthCredentials =
          await this.oauthCredentialsService.getCredentials(
            providerSlug,
            organizationId,
          );
        if (oauthCredentials) {
          const newToken = await this.credentialVaultService.refreshOAuthTokens(
            connectionId,
            {
              tokenUrl: oauthConfig.tokenUrl,
              refreshUrl: oauthConfig.refreshUrl,
              clientId: oauthCredentials.clientId,
              clientSecret: oauthCredentials.clientSecret,
              clientAuthMethod: oauthConfig.clientAuthMethod,
              // Upstream also sends scope and tokenParams here. Our
              // CredentialVaultService.refreshOAuthTokens does not accept them
              // yet, and that OAuth path is shared with every live integration,
              // so it is not widened from here. Omitting scope is the RFC 6749
              // default: the new token keeps the original scope.
            },
          );
          if (newToken) {
            credentials =
              await this.credentialVaultService.getDecryptedCredentials(
                connectionId,
              );
          }
        }
      } catch (refreshError) {
        this.logger.warn(
          `Token refresh failed for ${providerSlug}, trying with existing token: ${refreshError}`,
        );
      }
    }

    const accessToken = credentials?.access_token;
    this.logger.log(
      `[DynamicSync] Credentials ready for "${providerSlug}" (auth=${manifest.auth.type}, hasToken=${!!accessToken})`,
    );

    // 5. Create a sync run record (same table as check runs — agent reads both the same way)
    const syncRun = await this.checkRunRepo.create({
      connectionId,
      checkId: `sync:${providerSlug}`,
      checkName: `Employee Sync: ${manifest.name}`,
    });

    // 6. Create CheckContext with logging that captures to the run
    const { ctx, getResults } = createCheckContext({
      manifest,
      accessToken: typeof accessToken === 'string' ? accessToken : undefined,
      credentials: (credentials ?? {}) as Record<string, string>,
      variables: ((connection.variables as Record<string, unknown>) ??
        {}) as Record<string, string | boolean | number | string[]>,
      connectionId,
      organizationId,
      metadata: (connection.metadata as Record<string, unknown>) ?? {},
      logger: {
        info: (msg, data) => this.logger.log(msg, data),
        warn: (msg, data) => this.logger.warn(msg, data),
        error: (msg, data) => this.logger.error(msg, data),
      },
    });

    try {
      // 7. Run sync definition → get SyncEmployee[]
      const syncDefinition =
        dynamicIntegration.syncDefinition as unknown as SyncDefinition;
      const syncRunner = interpretDeclarativeSync({
        definition: syncDefinition,
      });

      const employees = await syncRunner.run(ctx);

      this.logger.log(
        `[DynamicSync] Sync definition produced ${employees.length} employees for "${providerSlug}"`,
      );

      // Resolve the org's configured include/exclude email filter from the
      // connection variables. This lets dynamic providers (e.g. Microsoft
      // Entra ID) limit which users are synced via the same
      // sync_user_filter_mode / sync_excluded_emails / sync_included_emails
      // variables that Google Workspace and JumpCloud already honor. Absent
      // those variables this resolves to 'all' (import everyone — unchanged).
      const syncFilter = resolveSyncEmployeeFilter(
        (connection.variables as Record<string, unknown>) ?? {},
      );
      this.logger.log(
        `[DynamicSync] Employee filter mode="${syncFilter.mode}" excluded=${syncFilter.excludedTerms.length} included=${syncFilter.includedTerms.length} for "${providerSlug}"`,
      );

      // 8. Process employees via generic service
      const result = await this.genericSyncService.processEmployees({
        organizationId,
        employees,
        options: {
          providerName: manifest.name,
          // `SyncDefinition` (from @trycompai/integration-platform) doesn't
          // declare `isDirectorySource`, but the underlying Prisma JSON value
          // may carry it. Structural cast lets us read the optional flag
          // with a safe `?? false` fallback.
          isDirectorySource:
            (syncDefinition as { isDirectorySource?: boolean })
              .isDirectorySource ?? false,
          syncFilter,
        },
      });

      // 9. Persist execution logs + results to the run record
      const executionLogs = getResults().logs.map((log) => ({
        level: log.level,
        message: log.message,
        ...(log.data ? { data: log.data } : {}),
        timestamp: log.timestamp.toISOString(),
      }));

      const startTime = syncRun.startedAt?.getTime() || Date.now();
      await this.checkRunRepo.complete(syncRun.id, {
        // Zero found is held, not a pass: an empty list is what a wrong field or
        // a missing directory scope produces.
        status: decideSyncRunStatus({
          totalFound: result.totalFound,
          errors: result.errors,
        }),
        durationMs: Date.now() - startTime,
        totalChecked: result.totalFound,
        passedCount: result.imported + result.reactivated,
        failedCount: result.errors,
        logs:
          executionLogs.length > 0
            ? (executionLogs as unknown as Prisma.InputJsonValue)
            : undefined,
      });

      this.logger.log(
        `[DynamicSync] Sync complete for "${providerSlug}": imported=${result.imported} skipped=${result.skipped} deactivated=${result.deactivated} reactivated=${result.reactivated} errors=${result.errors}`,
      );

      return {
        ...result,
        syncRunId: syncRun.id,
      };
    } catch (error) {
      // Persist error + whatever logs were captured before the failure
      const executionLogs = getResults().logs.map((log) => ({
        level: log.level,
        message: log.message,
        ...(log.data ? { data: log.data } : {}),
        timestamp: log.timestamp.toISOString(),
      }));

      const errorMessage =
        error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;

      const startTime = syncRun.startedAt?.getTime() || Date.now();
      await this.checkRunRepo.complete(syncRun.id, {
        status: 'failed',
        durationMs: Date.now() - startTime,
        totalChecked: 0,
        passedCount: 0,
        failedCount: 0,
        errorMessage,
        logs: [
          ...executionLogs,
          {
            level: 'error',
            message: `Sync execution failed: ${errorMessage}`,
            ...(errorStack ? { data: { stack: errorStack } } : {}),
            timestamp: new Date().toISOString(),
          },
        ] as unknown as Prisma.InputJsonValue,
      });

      this.logger.error(
        `[DynamicSync] Sync failed for "${providerSlug}": ${errorMessage}`,
      );

      throw new HttpException(
        {
          message: `Sync execution failed: ${errorMessage}`,
          syncRunId: syncRun.id,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Generic device sync endpoint for dynamic integrations.
   * Runs the deviceSyncDefinition (DSL/code steps) and processes the resulting devices.
   */
  @Post('dynamic/:providerSlug/devices')
  @ApiOperation({ summary: 'Sync devices for a dynamic provider' })
  @RequirePermission('integration', 'update')
  async syncDynamicProviderDevices(
    @OrganizationId() organizationId: string,
    @Param('providerSlug') providerSlug: string,
    @Query('connectionId') connectionId: string,
  ) {
    if (!connectionId) {
      throw new HttpException(
        'connectionId is required',
        HttpStatus.BAD_REQUEST,
      );
    }

    this.logger.log(
      `[DeviceSync] Starting sync for provider="${providerSlug}" connection="${connectionId}" org="${organizationId}"`,
    );

    // 1. Validate connection
    const connection = await this.connectionRepository.findById(connectionId);
    if (!connection || connection.organizationId !== organizationId) {
      throw new HttpException('Connection not found', HttpStatus.NOT_FOUND);
    }

    // Verify the connection actually belongs to the requested provider, so a
    // connectionId for one provider can't be driven through another's manifest
    // and sync logic.
    const expectedProvider = await db.integrationProvider.findUnique({
      where: { slug: providerSlug },
      select: { id: true },
    });
    if (!expectedProvider || connection.providerId !== expectedProvider.id) {
      throw new HttpException(
        `Connection does not belong to provider "${providerSlug}"`,
        HttpStatus.BAD_REQUEST,
      );
    }

    // 2. Get manifest from registry — must have 'device_sync' capability
    const manifest = getManifest(providerSlug);
    if (!manifest) {
      throw new HttpException(
        `Integration "${providerSlug}" not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    if (!manifest.capabilities?.includes('device_sync')) {
      throw new HttpException(
        `Integration "${providerSlug}" does not support device sync`,
        HttpStatus.BAD_REQUEST,
      );
    }

    // 3. Get dynamic integration — must have deviceSyncDefinition
    const dynamicIntegration =
      await this.dynamicIntegrationRepo.findBySlug(providerSlug);
    if (!dynamicIntegration?.deviceSyncDefinition) {
      throw new HttpException(
        `Integration "${providerSlug}" has no device sync definition`,
        HttpStatus.BAD_REQUEST,
      );
    }

    // 4. Get & refresh credentials
    let credentials =
      await this.credentialVaultService.getDecryptedCredentials(connectionId);
    if (!credentials) {
      throw new HttpException(
        'No valid credentials found. Please reconnect the integration.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    // Try to refresh OAuth token if applicable
    if (manifest.auth.type === 'oauth2' && credentials.refresh_token) {
      const oauthConfig = manifest.auth.config;
      try {
        const oauthCredentials =
          await this.oauthCredentialsService.getCredentials(
            providerSlug,
            organizationId,
          );
        if (oauthCredentials) {
          const newToken = await this.credentialVaultService.refreshOAuthTokens(
            connectionId,
            {
              tokenUrl: oauthConfig.tokenUrl,
              refreshUrl: oauthConfig.refreshUrl,
              clientId: oauthCredentials.clientId,
              clientSecret: oauthCredentials.clientSecret,
              clientAuthMethod: oauthConfig.clientAuthMethod,
            },
          );
          if (newToken) {
            credentials =
              await this.credentialVaultService.getDecryptedCredentials(
                connectionId,
              );
          }
        }
      } catch (refreshError) {
        this.logger.warn(
          `Token refresh failed for ${providerSlug}, trying with existing token: ${refreshError}`,
        );
      }
    }

    const accessToken = credentials?.access_token;
    this.logger.log(
      `[DeviceSync] Credentials ready for "${providerSlug}" (auth=${manifest.auth.type}, hasToken=${!!accessToken})`,
    );

    // 5. Create a sync run record
    const syncRun = await this.checkRunRepo.create({
      connectionId,
      checkId: `device-sync:${providerSlug}`,
      checkName: `Device Sync: ${manifest.name}`,
    });

    // 6. Create CheckContext with logging that captures to the run
    const { ctx, getResults } = createCheckContext({
      manifest,
      accessToken: typeof accessToken === 'string' ? accessToken : undefined,
      credentials: (credentials ?? {}) as Record<string, string>,
      variables: ((connection.variables as Record<string, unknown>) ??
        {}) as Record<string, string | boolean | number | string[]>,
      connectionId,
      organizationId,
      metadata: (connection.metadata as Record<string, unknown>) ?? {},
      logger: {
        info: (msg, data) => this.logger.log(msg, data),
        warn: (msg, data) => this.logger.warn(msg, data),
        error: (msg, data) => this.logger.error(msg, data),
      },
    });

    try {
      // 7. Run device sync definition → get validated device list
      const syncDefinition =
        dynamicIntegration.deviceSyncDefinition as unknown as SyncDefinition;
      const syncRunner = interpretDeclarativeDeviceSync({
        definition: syncDefinition,
      });

      const validDevices = await syncRunner.run(ctx);

      this.logger.log(
        `[DeviceSync] Device sync definition produced ${validDevices.length} valid devices for "${providerSlug}"`,
      );

      // 8. Process devices via generic service
      const result = await this.genericDeviceSyncService.processDevices({
        organizationId,
        connectionId,
        devices: validDevices,
        options: {
          providerName: manifest.name,
          isDirectorySource:
            (syncDefinition as { isDirectorySource?: boolean })
              .isDirectorySource ?? false,
        },
      });

      // 9. Persist execution logs + results to the run record
      const executionLogs = getResults().logs.map((log) => ({
        level: log.level,
        message: log.message,
        ...(log.data ? { data: log.data } : {}),
        timestamp: log.timestamp.toISOString(),
      }));

      const startTime = syncRun.startedAt?.getTime() || Date.now();
      await this.checkRunRepo.complete(syncRun.id, {
        // Zero found is held, not a pass: an empty list is what a wrong field or
        // a missing directory scope produces.
        status: decideSyncRunStatus({
          totalFound: result.totalFound,
          errors: result.errors,
        }),
        durationMs: Date.now() - startTime,
        totalChecked: result.totalFound,
        passedCount: result.imported + result.updated,
        failedCount: result.errors,
        logs:
          executionLogs.length > 0
            ? (executionLogs as unknown as Prisma.InputJsonValue)
            : undefined,
      });

      // Record that a device sync ran so the People → Devices selector can show
      // "Last synced" (mirrors the employee sync path).
      await this.connectionRepository.update(connectionId, {
        lastSyncAt: new Date(),
      });

      this.logger.log(
        `[DeviceSync] Sync complete for "${providerSlug}": imported=${result.imported} updated=${result.updated} removed=${result.removed} skipped=${result.skipped} errors=${result.errors}`,
      );

      return {
        ...result,
        syncRunId: syncRun.id,
      };
    } catch (error) {
      // Persist error + whatever logs were captured before the failure
      const executionLogs = getResults().logs.map((log) => ({
        level: log.level,
        message: log.message,
        ...(log.data ? { data: log.data } : {}),
        timestamp: log.timestamp.toISOString(),
      }));

      const errorMessage =
        error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;

      const startTime = syncRun.startedAt?.getTime() || Date.now();
      await this.checkRunRepo.complete(syncRun.id, {
        status: 'failed',
        durationMs: Date.now() - startTime,
        totalChecked: 0,
        passedCount: 0,
        failedCount: 0,
        errorMessage,
        logs: [
          ...executionLogs,
          {
            level: 'error',
            message: `Device sync execution failed: ${errorMessage}`,
            ...(errorStack ? { data: { stack: errorStack } } : {}),
            timestamp: new Date().toISOString(),
          },
        ] as unknown as Prisma.InputJsonValue,
      });

      this.logger.error(
        `[DeviceSync] Sync failed for "${providerSlug}": ${errorMessage}`,
      );

      throw new HttpException(
        {
          message: `Device sync execution failed: ${errorMessage}`,
          syncRunId: syncRun.id,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
