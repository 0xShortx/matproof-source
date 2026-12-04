/**
 * Trigger.dev cross-project helper for triggering apps/api tasks from apps/app.
 *
 * Background: apps/app and apps/api each have their own Trigger.dev project
 * (because v4 only allows one "current" version per project, and two deploys
 * to the same project clobber each other). apps/app's TRIGGER_SECRET_KEY
 * authenticates against the apps/app project. To trigger a task that lives
 * in apps/api (NIS2 classifier, GDPR DPIA, ai-system-auto-classify,
 * csrd-screen-single-vendor) we have to authenticate against apps/api's
 * project using its secret key.
 *
 * Usage:
 *   import { triggerApiTask } from '@/lib/trigger-api-client';
 *   await triggerApiTask('nis2-entity-classification', { organizationId, ... });
 *
 * The TRIGGER_SECRET_KEY_API env var must be set in every environment that
 * exercises these code paths (prod, staging, local dev).
 */
import { auth, tasks } from '@trigger.dev/sdk';

type AppApiTaskHandle = Awaited<ReturnType<typeof tasks.trigger>>;

const API_PROJECT_SECRET_KEY = process.env.TRIGGER_SECRET_KEY_API;

export async function triggerApiTask(
  taskId: string,
  payload: Record<string, unknown>,
): Promise<AppApiTaskHandle> {
  if (!API_PROJECT_SECRET_KEY) {
    throw new Error(
      'TRIGGER_SECRET_KEY_API is not set — apps/app cannot trigger apps/api tasks. ' +
        'Add the apps/api project secret key to env (see apps/app/.env.example).',
    );
  }
  return auth.withAuth({ accessToken: API_PROJECT_SECRET_KEY }, async () => {
    return tasks.trigger(taskId, payload);
  });
}
