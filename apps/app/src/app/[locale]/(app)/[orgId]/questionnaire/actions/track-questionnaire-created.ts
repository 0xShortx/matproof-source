'use server';

import { authActionClient } from '@/actions/safe-action';
import { trackFirstValue } from '@/lib/getting-started/track-first-value';
import { db } from '@db/server';
import { z } from 'zod';

/** A questionnaire only counts as "created now" for this long after its row. */
const MAX_AGE_MS = 10 * 60 * 1000;

/**
 * Uploaded questionnaires are created by the API (upload-and-parse). The app
 * client calls this right after a successful parse, so the
 * `questionnaire_created` / `first_value` funnel events come from the app
 * side, like the other first-value events. Only a fresh questionnaire of the
 * active org is tracked.
 */
export const trackQuestionnaireCreatedAction = authActionClient
  .inputSchema(z.object({ questionnaireId: z.string().min(1) }))
  .metadata({ name: 'track-questionnaire-created' })
  .action(async ({ parsedInput, ctx }) => {
    const organizationId = ctx.session.activeOrganizationId;
    if (!organizationId) return { success: false as const };

    const questionnaire = await db.questionnaire.findFirst({
      where: { id: parsedInput.questionnaireId, organizationId },
      select: { id: true, createdAt: true, totalQuestions: true, source: true },
    });
    if (!questionnaire || Date.now() - questionnaire.createdAt.getTime() > MAX_AGE_MS) {
      return { success: false as const };
    }

    await trackFirstValue({
      event: 'questionnaire_created',
      organizationId,
      userId: ctx.user.id,
      properties: {
        questionnaireId: questionnaire.id,
        source: 'upload',
        totalQuestions: questionnaire.totalQuestions,
      },
    });

    return { success: true as const };
  });
