import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { registry } from '@matproof/integration-platform';
import { DynamicIntegrationRepository } from '../repositories/dynamic-integration.repository';
import { convertDynamicIntegrations } from './dynamic-manifest-builder';

@Injectable()
export class DynamicManifestLoaderService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(DynamicManifestLoaderService.name);
  private retryTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly dynamicIntegrationRepo: DynamicIntegrationRepository,
  ) {}

  async onModuleInit() {
    try {
      await this.loadDynamicManifests();
    } catch (error) {
      this.logManifestLoadFailure(error, 'boot');
      // Retry only until the first successful load (Postgres not up yet is
      // common in local dev). After that, every write path in
      // DynamicIntegrationsController calls invalidateCache(), so there is
      // nothing to poll for. A standing interval here queried Neon every 60s,
      // which kept prod and staging from ever scaling to zero (~$30/mo).
      this.scheduleRetry();
    }
  }

  onModuleDestroy() {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  private scheduleRetry() {
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.loadDynamicManifests().catch((err) => {
        if (this.isDatabaseUnavailable(err)) {
          this.logger.debug(
            'Dynamic manifests skipped: database still unreachable',
          );
        } else {
          this.logger.error('Retry of dynamic manifest load failed', err);
        }
        this.scheduleRetry();
      });
    }, 60_000);
  }

  private isDatabaseUnavailable(error: unknown): boolean {
    if (error instanceof Prisma.PrismaClientInitializationError) {
      return true;
    }
    // Prisma known-request errors use P-prefixed codes — P1001 is
    // "Can't reach database server". System-level codes like ECONNREFUSED
    // only appear in the underlying Error.message, handled below.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P1001'
    ) {
      return true;
    }
    if (error instanceof Error) {
      return (
        error.message.includes("Can't reach database server") ||
        error.message.includes('ECONNREFUSED')
      );
    }
    return false;
  }

  private logManifestLoadFailure(error: unknown, phase: 'boot') {
    if (this.isDatabaseUnavailable(error)) {
      this.logger.warn(
        'Dynamic integration manifests not loaded: database unreachable. Start Postgres (e.g. packages/db docker) or set DATABASE_URL. Manifests will load when the DB is reachable.',
      );
      return;
    }
    this.logger.error(`Failed to load dynamic manifests on ${phase}`, error);
  }

  /**
   * Load all active dynamic integrations from DB and merge into the registry.
   */
  async loadDynamicManifests(): Promise<void> {
    const integrations = await this.dynamicIntegrationRepo.findActive();

    const manifests = convertDynamicIntegrations(integrations, (slug, error) => {
      this.logger.error(
        `Failed to convert dynamic integration "${slug}": ${error instanceof Error ? error.message : String(error)}`,
      );
    });

    registry.refreshDynamic(manifests);
    this.logger.log(
      `Loaded ${manifests.length} dynamic integrations into registry`,
    );
  }

  /**
   * Invalidate cache — force reload from DB.
   * Call this after creating/updating/deleting dynamic integrations.
   */
  async invalidateCache(): Promise<void> {
    await this.loadDynamicManifests();
  }

}
