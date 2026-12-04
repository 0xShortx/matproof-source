import { Injectable, Logger } from '@nestjs/common';
import { tasks } from '@trigger.dev/sdk';
import { getManifest } from '@matproof/integration-platform';
import { db } from '@matproof/db';
import { parseDisabledTaskChecks } from '../utils/disabled-task-checks';
import { ConnectionRepository } from '../repositories/connection.repository';
import { ProviderRepository } from '../repositories/provider.repository';

@Injectable()
export class AutoCheckRunnerService {
  private readonly logger = new Logger(AutoCheckRunnerService.name);

  constructor(
    private readonly connectionRepository: ConnectionRepository,
    private readonly providerRepository: ProviderRepository,
  ) {}

  /**
   * Determine if a connection can auto-run checks based on:
   * 1. The provider has checks defined
   * 2. All required variables are configured (or there are no required variables)
   */
  async canAutoRunChecks(connectionId: string): Promise<{
    canRun: boolean;
    reason?: string;
  }> {
    const connection = await this.connectionRepository.findById(connectionId);
    if (!connection) {
      return { canRun: false, reason: 'Connection not found' };
    }

    const provider = await this.providerRepository.findById(
      connection.providerId,
    );
    if (!provider) {
      return { canRun: false, reason: 'Provider not found' };
    }

    const manifest = getManifest(provider.slug);
    if (!manifest) {
      return { canRun: false, reason: 'Manifest not found' };
    }

    // Check if the provider has any checks
    if (!manifest.checks || manifest.checks.length === 0) {
      return { canRun: false, reason: 'No checks defined for this provider' };
    }

    // Collect all required variables (manifest-level and check-level)
    const requiredVariables = new Set<string>();

    // Manifest-level variables
    for (const variable of manifest.variables || []) {
      if (variable.required) {
        requiredVariables.add(variable.id);
      }
    }

    // Check-level variables
    for (const check of manifest.checks) {
      if (check.variables) {
        for (const variable of check.variables) {
          if (variable.required) {
            requiredVariables.add(variable.id);
          }
        }
      }
    }

    // Check if all required variables are configured
    const configuredVariables =
      (connection.variables as Record<string, unknown>) || {};
    const missingVariables: string[] = [];

    for (const requiredVar of requiredVariables) {
      const value = configuredVariables[requiredVar];
      // Check for empty values
      if (value === undefined || value === null || value === '') {
        missingVariables.push(requiredVar);
      }
      // Check for empty arrays
      if (Array.isArray(value) && value.length === 0) {
        missingVariables.push(requiredVar);
      }
    }

    if (missingVariables.length > 0) {
      return {
        canRun: false,
        reason: `Missing required variables: ${missingVariables.join(', ')}`,
      };
    }

    return { canRun: true };
  }

  /**
   * Auto-run checks for a connection if conditions are met.
   * Triggers a Trigger.dev task for reliable background execution.
   * Returns true if the task was triggered, false otherwise.
   */
  async tryAutoRunChecks(connectionId: string): Promise<boolean> {
    const connection = await this.connectionRepository.findById(connectionId);
    if (!connection) {
      this.logger.warn(`Connection ${connectionId} not found`);
      return false;
    }

    const provider = await this.providerRepository.findById(
      connection.providerId,
    );
    if (!provider) {
      this.logger.warn(`Provider not found for connection ${connectionId}`);
      return false;
    }

    const { canRun, reason } = await this.canAutoRunChecks(connectionId);

    if (!canRun) {
      this.logger.log(
        `Skipping auto-run for connection ${connectionId}: ${reason}`,
      );
      return false;
    }

    try {
      // Trigger the Trigger.dev task for reliable background execution
      const handle = await tasks.trigger('run-connection-checks', {
        connectionId,
        organizationId: connection.organizationId,
        providerSlug: provider.slug,
      });

      this.logger.log(
        `Triggered auto-run checks for ${provider.slug} (task: ${handle.id})`,
      );

      // Also run the checks per mapped task right away, so passing checks show
      // up as evidence on the task/control pages now instead of after the
      // next daily 06:00 UTC orchestrator. Best effort: never fails the connect.
      this.triggerTaskChecksForConnection(
        connectionId,
        connection.organizationId,
        provider.slug,
        connection.metadata,
      ).catch((err) => {
        this.logger.warn(
          `Failed to trigger task-scoped checks for ${connectionId}: ${err instanceof Error ? err.message : String(err)}`,
        );
      });

      return true;
    } catch (error) {
      this.logger.error(
        `Failed to trigger auto-run checks for ${connectionId}`,
        error,
      );
      return false;
    }
  }

  /**
   * Triggers run-task-integration-checks for every org task whose template is
   * mapped by one of the provider's checks (same selection as the daily
   * integration-checks-schedule, without the "due today" filter).
   * Returns the number of task runs triggered.
   */
  async triggerTaskChecksForConnection(
    connectionId: string,
    organizationId: string,
    providerSlug: string,
    connectionMetadata: unknown,
  ): Promise<number> {
    const manifest = getManifest(providerSlug);
    const checks = manifest?.checks ?? [];
    const templateIds = [
      ...new Set(
        checks
          .map((c) => c.taskMapping)
          .filter((id): id is NonNullable<typeof id> => !!id),
      ),
    ] as string[];
    if (templateIds.length === 0) return 0;

    const orgTasks = await db.task.findMany({
      where: { organizationId, taskTemplateId: { in: templateIds } },
      select: { id: true, title: true, taskTemplateId: true },
    });
    if (orgTasks.length === 0) return 0;

    const disabledByTask = parseDisabledTaskChecks(connectionMetadata);
    const payloads = orgTasks
      .map((t) => {
        const disabled = new Set(disabledByTask[t.id] ?? []);
        const checkIds = checks
          .filter((c) => c.taskMapping === t.taskTemplateId && !disabled.has(c.id))
          .map((c) => c.id);
        return {
          payload: {
            taskId: t.id,
            taskTitle: t.title,
            connectionId,
            providerSlug,
            organizationId,
            checkIds,
          },
        };
      })
      .filter((item) => item.payload.checkIds.length > 0);

    if (payloads.length === 0) return 0;

    await tasks.batchTrigger('run-task-integration-checks', payloads);
    this.logger.log(
      `Triggered ${payloads.length} task-scoped check run(s) for ${providerSlug} (connection ${connectionId})`,
    );
    return payloads.length;
  }
}
