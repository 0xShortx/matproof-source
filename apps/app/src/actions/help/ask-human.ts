'use server';

import { env } from '@/env.mjs';
import { getChecklist } from '@/lib/getting-started/get-checklist-data';
import { db } from '@db/server';
import { sendSupportRequestEmail } from '@matproof/email/lib/support-request';
import { client } from '@matproof/kv';
import { Ratelimit } from '@upstash/ratelimit';
import { z } from 'zod';
import { authWithOrgAccessClient } from '../safe-action';

/**
 * "Ask a human" from the help panel. Sends the question to support@matproof.com
 * with org id, user email, page URL and the org's setup state. The user is told
 * we answer in 1 business day. Replies go straight to the user (replyTo).
 *
 * Rate limit: 5 questions per user per hour, on top of the generic action limit.
 */
const limiter =
  env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
    ? new Ratelimit({
        redis: client,
        limiter: Ratelimit.slidingWindow(5, '1 h'),
        prefix: 'help-ask-human',
      })
    : undefined;

export const askHumanAction = authWithOrgAccessClient
  .inputSchema(
    z.object({
      organizationId: z.string().min(1),
      question: z.string().trim().min(10).max(5000),
      pageUrl: z.string().max(2000).optional(),
    }),
  )
  .metadata({ name: 'help-ask-human' })
  .action(async ({ parsedInput, ctx }) => {
    const { organizationId, question, pageUrl } = parsedInput;

    if (limiter) {
      const { success } = await limiter.limit(ctx.user.id);
      if (!success) return { success: false as const, error: 'rate_limited' as const };
    }

    const [org, checklist] = await Promise.all([
      db.organization.findUnique({
        where: { id: organizationId },
        select: { name: true, isDemo: true },
      }),
      getChecklist(organizationId).catch(() => null),
    ]);

    try {
      await sendSupportRequestEmail({
        question,
        userEmail: ctx.user.email,
        userName: ctx.user.name,
        organizationId,
        organizationName: org?.isDemo ? `${org.name} [DEMO]` : (org?.name ?? null),
        pageUrl: pageUrl ?? null,
        onboardingState: checklist?.summary ?? null,
      });
    } catch (error) {
      console.error('[help] ask-human send failed', error);
      return { success: false as const, error: 'send_failed' as const };
    }

    return { success: true as const };
  });
