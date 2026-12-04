import { db, type TaskFrequency, type TaskStatus } from '@matproof/db';
import { logger, tags, task } from '@trigger.dev/sdk';
import { BrowserbaseService } from '../../browserbase/browserbase.service';

const browserbaseService = new BrowserbaseService();

/**
 * Statuses that represent a deliberate decision by the customer rather than a
 * pending state. A scheduled automation must never overwrite one: `done` is the
 * outcome the run is trying to produce, and `not_relevant` means the customer
 * scoped the task out — flipping it to `done` would put a false claim into the
 * audit export, and flipping it to `failed` would resurrect work nobody owes.
 */
const AUTOMATION_PROTECTED_TASK_STATUSES: readonly TaskStatus[] = [
  'not_relevant',
];

export function isTaskStatusProtectedFromAutomation(
  status: TaskStatus | null | undefined,
): boolean {
  return !!status && AUTOMATION_PROTECTED_TASK_STATUSES.includes(status);
}

/** A successful capture promotes the task, unless it is already done or scoped out. */
export function shouldMarkTaskDoneAfterBrowserRun(
  status: TaskStatus | null | undefined,
): boolean {
  return (
    !!status &&
    status !== 'done' &&
    !isTaskStatusProtectedFromAutomation(status)
  );
}

/** A reauth failure fails the task, unless the customer scoped it out. */
export function shouldMarkTaskFailedAfterBrowserRun(
  status: TaskStatus | null | undefined,
): boolean {
  return !!status && !isTaskStatusProtectedFromAutomation(status);
}

/**
 * Worker task that runs a single browser automation.
 * Triggered by the orchestrator (browser-automations-schedule).
 */
export const runBrowserAutomation = task({
  id: 'run-browser-automation',
  maxDuration: 1000 * 60 * 10, // 10 minutes per automation
  queue: {
    concurrencyLimit: 80,
  },
  retry: {
    maxAttempts: 2,
    factor: 2,
    minTimeoutInMs: 5000,
    maxTimeoutInMs: 30000,
  },
  run: async (payload: {
    automationId: string;
    automationName: string;
    organizationId: string;
    taskId: string;
  }) => {
    await tags.add([`org:${payload.organizationId}`]);

    const { automationId, automationName, organizationId, taskId } = payload;

    logger.info(`Running browser automation "${automationName}"`, {
      automationId,
      organizationId,
      taskId,
    });

    // Verify automation exists and is enabled
    const automation = await db.browserAutomation.findUnique({
      where: { id: automationId },
    });

    if (!automation) {
      logger.error(`Automation not found: ${automationId}`);
      return { success: false, error: 'Automation not found' };
    }

    if (!automation.isEnabled) {
      logger.info(`Automation ${automationId} is disabled, skipping`);
      return { success: false, error: 'Automation is disabled', skipped: true };
    }

    // Check if org has browser context
    const context = await browserbaseService.getOrgContext(organizationId);
    if (!context) {
      logger.error(`No browser context for org ${organizationId}`);

      // Create a failed run record
      await db.browserAutomationRun.create({
        data: {
          automationId,
          status: 'failed',
          startedAt: new Date(),
          completedAt: new Date(),
          error: 'No browser context. Please connect your browser in settings.',
        },
      });

      return {
        success: false,
        error: 'No browser context',
        needsReauth: true,
      };
    }

    // Run the automation
    const result = await browserbaseService.runBrowserAutomation(
      automationId,
      organizationId,
    );

    if (result.success) {
      logger.info(`Automation ${automationId} completed successfully`, {
        runId: result.runId,
        screenshotUrl: result.screenshotUrl ? 'captured' : 'none',
      });

      // Update task status to done if screenshot was captured
      if (result.screenshotUrl) {
        // The db client is untyped in this app, so query results widen to
        // `any`. Naming the shape here keeps the status guard below honestly
        // type-checked instead of silently accepting anything.
        const currentTask = (await db.task.findUnique({
          where: { id: taskId },
          select: { status: true, frequency: true },
        })) as { status: TaskStatus; frequency: TaskFrequency | null } | null;

        if (
          currentTask &&
          shouldMarkTaskDoneAfterBrowserRun(currentTask.status)
        ) {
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

          logger.info(`Task ${taskId} marked as done`);
        }
      }
    } else {
      logger.error(`Automation ${automationId} failed`, {
        runId: result.runId,
        error: result.error,
        needsReauth: result.needsReauth,
      });

      // Mark task as failed if auth issue. This write used to be blind, so a
      // task the customer had scoped out as `not_relevant` was flipped to
      // `failed` by an automation that should not have been evaluating it at
      // all — read the current status first and leave that case alone.
      if (result.needsReauth) {
        const currentTask = (await db.task.findUnique({
          where: { id: taskId },
          select: { status: true },
        })) as { status: TaskStatus } | null;

        if (
          currentTask &&
          shouldMarkTaskFailedAfterBrowserRun(currentTask.status)
        ) {
          await db.task.update({
            where: { id: taskId },
            data: { status: 'failed' },
          });
        } else if (currentTask) {
          logger.info(
            `Task ${taskId} is ${currentTask.status} — leaving status untouched despite reauth failure`,
          );
        }
      }
    }

    // Write lastRunAt only when the automation actually executed (success
    // OR a legitimate failure verdict from the browser run). Auth/connection
    // failures are infra-level and retry on the next orchestrator tick — the
    // scheduler reads lastRunAt to decide whether the cadence period has
    // elapsed; not writing it on infra failure gives us crude-but-correct
    // retry without a separate retry-state column.
    const executed = result.success === true || !result.needsReauth;
    if (executed) {
      await db.browserAutomation.update({
        where: { id: automationId },
        data: { lastRunAt: new Date() },
      });
    }

    return {
      success: result.success,
      runId: result.runId,
      screenshotUrl: result.screenshotUrl,
      error: result.error,
      needsReauth: result.needsReauth,
    };
  },
});
