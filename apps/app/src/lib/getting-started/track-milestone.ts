import 'server-only';

import { track } from '@/app/posthog';
import { env } from '@/env.mjs';
import { client } from '@matproof/kv';
import { type Checklist, CHECKLIST_MILESTONE, reachedMilestone } from './checklist';

/**
 * Emits the PostHog funnel event `checklist_3_of_5` once per organization,
 * the first time a page render sees 3 or more checklist steps done.
 * Dedupe: Redis SET NX. Without Redis the event is not sent (no duplicates).
 * Never throws: tracking must not break the page.
 */
export async function trackChecklistMilestone(params: {
  organizationId: string;
  userId: string;
  checklist: Checklist;
}): Promise<void> {
  const { organizationId, userId, checklist } = params;
  if (!reachedMilestone(checklist)) return;
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) return;

  try {
    const first = await client.set(`getting-started:milestone:${CHECKLIST_MILESTONE}:${organizationId}`, '1', {
      nx: true,
    });
    if (first !== 'OK') return;
    await track(userId, 'checklist_3_of_5', {
      organizationId,
      completed: checklist.completed,
      total: checklist.total,
      steps: checklist.steps.filter((s) => s.done).map((s) => s.id),
    });
  } catch (error) {
    console.error('[getting-started] milestone tracking failed', error);
  }
}
