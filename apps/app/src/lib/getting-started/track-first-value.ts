import 'server-only';

import { track } from '@/app/posthog';
import { env } from '@/env.mjs';
import { client } from '@matproof/kv';

/**
 * "First value" actions a new trial org can take without any integration
 * (plan-activation-2026-11-21.md, A4).
 */
export type FirstValueEvent =
  'policies_published' | 'trust_portal_enabled' | 'questionnaire_created';

export const firstValueKey = (organizationId: string) =>
  `getting-started:first-value:${organizationId}`;

/**
 * Sends the PostHog server event for a first-value action, and the
 * `first_value` event once per organization (Redis SET NX, same pattern as
 * `checklist_3_of_5` in ./track-milestone.ts). Without Redis only the action
 * event is sent, so `first_value` never has duplicates.
 * Never throws: tracking must not break the action.
 */
export async function trackFirstValue(params: {
  event: FirstValueEvent;
  organizationId: string;
  userId: string;
  properties?: Record<string, unknown>;
}): Promise<void> {
  const { event, organizationId, userId, properties } = params;

  try {
    await track(userId, event, { organizationId, ...properties });

    if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) return;
    const first = await client.set(firstValueKey(organizationId), event, { nx: true });
    if (first !== 'OK') return;
    await track(userId, 'first_value', { organizationId, firstEvent: event });
  } catch (error) {
    console.error('[getting-started] first-value tracking failed', error);
  }
}
