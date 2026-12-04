import { findingsRequireReview, getManifest, runAllChecks } from '@matproof/integration-platform';
import { db } from '@matproof/db';
import { logger, tags, task } from '@trigger.dev/sdk';
import { ensureManifestAvailable } from './load-dynamic-manifests';
import { parseDisabledTaskChecks } from '../../integration-platform/utils/disabled-task-checks';
import {
  classifyFailure,
  decideRunStatus,
  decideTaskStatus,
  type CheckResultStatus,
} from '../../integration-platform/utils/task-check-evaluation';

/**
 * Worker task that runs integration checks for a single task.
 * Triggered by the orchestrator (integration-checks-schedule).
 */
export const runTaskIntegrationChecks = task({
  id: 'run-task-integration-checks',
  maxDuration: 1000 * 60 * 15, // 15 minutes per task
  run: async (payload: {
    taskId: string;
    taskTitle: string;
    connectionId: string;
    providerSlug: string;
    organizationId: string;
    checkIds: string[];
  }) => {
    await tags.add([`org:${payload.organizationId}`]);

    const {
      taskId,
      taskTitle,
      connectionId,
      providerSlug,
      organizationId,
      checkIds,
    } = payload;

    logger.info(`Running integration checks for task "${taskTitle}"`, {
      taskId,
      connectionId,
      provider: providerSlug,
      checkCount: checkIds.length,
    });

    // DB-backed integrations are absent from this runtime's registry until we
    // load them. Without this the checks silently never run.
    await ensureManifestAvailable(providerSlug);

    const manifest = getManifest(providerSlug);

    if (!manifest) {
      logger.error(`Manifest not found for provider: ${providerSlug}`);
      return { success: false, error: `Manifest not found: ${providerSlug}` };
    }

    // Get connection
    const connection = await db.integrationConnection.findUnique({
      where: { id: connectionId },
    });

    if (!connection || connection.status !== 'active') {
      logger.error(`Connection not found or inactive: ${connectionId}`);
      return { success: false, error: 'Connection not found or inactive' };
    }

    // Ensure we have valid credentials (refresh OAuth tokens if needed)
    const apiUrl = process.env.BASE_URL || 'http://localhost:3333';
    let credentials: Record<string, string>;

    try {
      logger.info('Ensuring valid credentials (refreshing if needed)...');
      const response = await fetch(
        `${apiUrl}/v1/integrations/connections/${connectionId}/ensure-valid-credentials?organizationId=${organizationId}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage =
          (errorData as { message?: string }).message ||
          `Failed to get valid credentials: ${response.status}`;
        logger.error(errorMessage);

        // If unauthorized, mark connection as error
        if (response.status === 401) {
          await db.integrationConnection.update({
            where: { id: connectionId },
            data: {
              status: 'error',
              errorMessage:
                'OAuth token expired. Please reconnect the integration.',
            },
          });
        }

        return { success: false, error: errorMessage };
      }

      const result = (await response.json()) as {
        success: boolean;
        credentials: Record<string, string>;
      };
      credentials = result.credentials;
      logger.info('Credentials validated successfully');
    } catch (error) {
      logger.error('Failed to ensure valid credentials', {
        error: error instanceof Error ? error.message : String(error),
      });
      return { success: false, error: 'Failed to validate credentials' };
    }

    // Validate credentials based on auth type
    if (manifest.auth.type === 'oauth2' && !credentials.access_token) {
      logger.error(
        `No OAuth access token found for connection: ${connectionId}`,
      );
      return {
        success: false,
        error: 'No OAuth access token found. Please reconnect.',
      };
    }

    if (
      manifest.auth.type === 'custom' &&
      Object.keys(credentials).length === 0
    ) {
      logger.error(
        `No credentials found for custom integration: ${connectionId}`,
      );
      return {
        success: false,
        error: 'No credentials found for custom integration',
      };
    }

    const variables =
      (connection.variables as Record<
        string,
        string | number | boolean | string[] | undefined
      >) || {};

    // Defensive per-task disable filter: the orchestrator already removes
    // disabled checks, but a user may disconnect a check between batching and
    // execution. Re-resolve the disabled set from the just-fetched connection
    // metadata and skip anything that's now disabled.
    const disabledForThisTask = new Set(
      parseDisabledTaskChecks(connection.metadata)[taskId] ?? [],
    );
    const effectiveCheckIds = checkIds.filter(
      (id) => !disabledForThisTask.has(id),
    );
    if (effectiveCheckIds.length < checkIds.length) {
      logger.info(
        `Skipping ${
          checkIds.length - effectiveCheckIds.length
        } disabled check(s) for task ${taskId}`,
      );
    }

    // Track overall results across all checks for this task
    let totalFindings = 0;
    let totalPassing = 0;
    // Count of real, customer-side failing checks (a check that produced a
    // genuine compliance finding). Only these flip the task red.
    let realFailures = 0;
    // Self-heal: count of checks HELD as `inconclusive` (our-side / transient
    // execution errors). A held check must NOT flip the task red and must NOT
    // let the task be marked done while it is unresolved.
    let heldCount = 0;
    // `hasExecutionErrors` flags transient infra problems (provider 5xx,
    // expired token mid-loop, etc.) where the check couldn't run — i.e. the
    // same set that is now held as `inconclusive`. We use this to decide
    // whether to write `integrationLastRunAt` — on infra error we skip the
    // write so the next orchestrator tick retries instead of waiting a full
    // schedule period.
    let hasExecutionErrors = false;

    // Run only the checks that apply to this task
    try {
      for (const checkId of effectiveCheckIds) {
        const result = await runAllChecks({
          manifest,
          accessToken: credentials.access_token ?? undefined,
          credentials,
          variables,
          connectionId,
          organizationId,
          checkId, // Run specific check
          logger: {
            info: (msg, data) => logger.info(msg, data),
            warn: (msg, data) => logger.warn(msg, data),
            error: (msg, data) => logger.error(msg, data),
          },
        });

        const checkResult = result.results[0];
        if (!checkResult) continue;

        // Self-heal classification: an execution error (`error`) is HELD as
        // `inconclusive` (our-side, hidden from the customer) instead of stored
        // as a false `failed`. A real finding (`failed`) still shows red.
        const resultStatus = checkResult.status as CheckResultStatus;
        const runStatus = decideRunStatus({
          resultStatus,
          isDynamic: findingsRequireReview(providerSlug),
        });
        const failureClass = classifyFailure(resultStatus);
        const isHeld = runStatus === 'inconclusive';

        // Accumulate results. HELD runs contribute nothing to task-status
        // accounting — they must not fail the task and must not count as
        // "evaluated" (which would let the task be marked done).
        if (isHeld) {
          heldCount += 1;
          hasExecutionErrors = true;
        } else {
          totalFindings += checkResult.result.findings.length;
          totalPassing += checkResult.result.passingResults.length;
          if (runStatus === 'failed') {
            realFailures += 1;
          }
        }

        // Store check run
        const checkRun = await db.integrationCheckRun.create({
          data: {
            connectionId,
            taskId,
            checkId: checkResult.checkId,
            checkName: checkResult.checkName,
            status: runStatus,
            failureClass,
            startedAt: new Date(),
            completedAt: new Date(),
            durationMs: checkResult.durationMs,
            totalChecked:
              checkResult.result.summary?.totalChecked ||
              checkResult.result.passingResults.length +
                checkResult.result.findings.length,
            passedCount: checkResult.result.passingResults.length,
            // Held runs report 0 confirmed failures (nothing is shown to the
            // customer as a compliance failure).
            failedCount: isHeld ? 0 : checkResult.result.findings.length,
            errorMessage: checkResult.error,
            logs: JSON.parse(JSON.stringify(checkResult.result.logs)),
          },
        });

        // Store individual results
        const resultsToStore = [
          ...checkResult.result.passingResults.map((r) => ({
            checkRunId: checkRun.id,
            passed: true,
            resourceType: r.resourceType,
            resourceId: r.resourceId,
            title: r.title,
            description: r.description,
            evidence: r.evidence
              ? JSON.parse(JSON.stringify(r.evidence))
              : undefined,
          })),
          ...checkResult.result.findings.map((f) => ({
            checkRunId: checkRun.id,
            passed: false,
            resourceType: f.resourceType,
            resourceId: f.resourceId,
            title: f.title,
            description: f.description,
            severity: f.severity,
            remediation: f.remediation,
            evidence: f.evidence
              ? JSON.parse(JSON.stringify(f.evidence))
              : undefined,
          })),
        ];

        if (resultsToStore.length > 0) {
          await db.integrationCheckResult.createMany({ data: resultsToStore });
        }

        logger.info(`Completed check ${checkId} for task ${taskId}`, {
          passed: checkResult.result.passingResults.length,
          findings: checkResult.result.findings.length,
        });
      }

      // Update connection's lastSyncAt
      await db.integrationConnection.update({
        where: { id: connectionId },
        data: { lastSyncAt: new Date() },
      });

      // Record a successful run on the task so the orchestrator's schedule
      // filter (`isDueToday`) can skip it on the next tick. "Successful"
      // here means every check executed — including checks that legitimately
      // found violations (`status: 'failed'`). We skip the write only when
      // a check couldn't execute (`status: 'error'`, e.g. transient provider
      // error), so the next orchestrator tick retries instead of waiting a
      // full period.
      if (!hasExecutionErrors) {
        await db.task.update({
          where: { id: taskId },
          data: { integrationLastRunAt: new Date() },
        });
      }

      // Update task status based on check results.
      //   - a real (customer-side) failure → failed
      //   - a held (inconclusive) run leaves the task UNCHANGED (not done, not
      //     failed) so an our-side breakage never shows as a false red and is
      //     never hidden behind a green "done".
      //   - all evaluated + passing → done
      const evaluated = totalPassing > 0 || totalFindings > 0;
      const nextTaskStatus = decideTaskStatus({
        effectiveFailures: realFailures,
        held: heldCount,
        evaluated,
      });

      if (nextTaskStatus === 'failed') {
        await db.task.update({
          where: { id: taskId },
          data: { status: 'failed' },
        });
        logger.info(
          `Task ${taskId} marked as failed due to ${totalFindings} findings across ${realFailures} failing check(s)`,
        );
      } else if (nextTaskStatus === 'done' && totalPassing > 0) {
        // Only update to done if not already done
        const currentTask = await db.task.findUnique({
          where: { id: taskId },
          select: { status: true, frequency: true },
        });
        if (currentTask && currentTask.status !== 'done') {
          // Calculate next review date based on frequency
          let reviewDate: Date | undefined;
          if (currentTask.frequency) {
            reviewDate = new Date();
            switch (currentTask.frequency) {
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
              status: 'done',
              ...(reviewDate ? { reviewDate } : {}),
            },
          });
          logger.info(
            `Task ${taskId} marked as done - all ${totalPassing} checks passed${reviewDate ? `, next review: ${reviewDate.toISOString()}` : ''}`,
          );
        }
      } else if (heldCount > 0) {
        logger.info(
          `Task ${taskId} left unchanged - ${heldCount} check(s) HELD as inconclusive (our-side/transient); not shown to the customer as failed`,
        );
      }

      return {
        success: true,
        taskId,
        checksRun: effectiveCheckIds.length,
        totalPassing,
        totalFindings,
        heldCount,
        taskStatus: nextTaskStatus,
      };
    } catch (error) {
      logger.error(`Failed to run checks for task ${taskId}`, {
        error: error instanceof Error ? error.message : String(error),
      });

      return {
        success: false,
        taskId,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  },
});
