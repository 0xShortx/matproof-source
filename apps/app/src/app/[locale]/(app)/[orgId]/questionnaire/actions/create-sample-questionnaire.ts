'use server';

import { authActionClient } from '@/actions/safe-action';
import { trackFirstValue } from '@/lib/getting-started/track-first-value';
import { PLAN_LIMITS } from '@/lib/pricing';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  SAMPLE_QUESTIONNAIRE_FILE_TYPE,
  SAMPLE_QUESTIONNAIRE_FILENAME,
  SAMPLE_QUESTIONNAIRE_QUESTIONS,
} from '../lib/sample-questionnaire';

/**
 * Creates the built-in sample questionnaire for the active org. The row has
 * the same shape as one from the API's upload-and-parse
 * (apps/api/src/questionnaire/utils/questionnaire-storage.ts), without a file,
 * so the detail page and its auto-answer flow work unchanged.
 * Applies the same monthly plan cap as the API (assertWithinPlanLimit).
 */
export const createSampleQuestionnaireAction = authActionClient
  .inputSchema(z.object({}))
  .metadata({
    name: 'create-sample-questionnaire',
    track: {
      event: 'create-sample-questionnaire',
      description: 'Create Sample Questionnaire',
      channel: 'server',
    },
  })
  .action(async ({ ctx }) => {
    const organizationId = ctx.session.activeOrganizationId;
    if (!organizationId) {
      return { success: false as const, error: 'Not authorized' };
    }

    // One sample per org: a second click opens the existing one (no duplicates,
    // and the sample uses at most one questionnaire slot).
    const existing = await db.questionnaire.findFirst({
      where: { organizationId, filename: SAMPLE_QUESTIONNAIRE_FILENAME, s3Key: '' },
      select: { id: true },
    });
    if (existing) {
      return { success: true as const, questionnaireId: existing.id };
    }

    const org = await db.organization.findUnique({
      where: { id: organizationId },
      select: { plan: true },
    });
    const plan = (org?.plan ?? 'free') as keyof typeof PLAN_LIMITS;
    const max = PLAN_LIMITS[plan]?.maxQuestionnairesPerMonth ?? 0;
    if (max === 0) {
      return {
        success: false as const,
        error: 'Questionnaires require a paid plan. Upgrade to Starter or higher to enable.',
      };
    }
    if (Number.isFinite(max)) {
      const startOfMonth = new Date();
      startOfMonth.setUTCDate(1);
      startOfMonth.setUTCHours(0, 0, 0, 0);
      const used = await db.questionnaire.count({
        where: { organizationId, createdAt: { gte: startOfMonth } },
      });
      if (used >= max) {
        return {
          success: false as const,
          error: `You've used ${used}/${max} questionnaires this month on the ${plan} plan. Upgrade for more.`,
        };
      }
    }

    const questionnaire = await db.questionnaire.create({
      data: {
        filename: SAMPLE_QUESTIONNAIRE_FILENAME,
        s3Key: '',
        fileType: SAMPLE_QUESTIONNAIRE_FILE_TYPE,
        fileSize: 0,
        organizationId,
        status: 'completed',
        parsedAt: new Date(),
        totalQuestions: SAMPLE_QUESTIONNAIRE_QUESTIONS.length,
        answeredQuestions: 0,
        source: 'internal',
        questions: {
          create: SAMPLE_QUESTIONNAIRE_QUESTIONS.map((question, index) => ({
            question,
            questionIndex: index,
            status: 'untouched' as const,
          })),
        },
      },
      select: { id: true },
    });

    // Funnel: questionnaire_created + first_value (once per org). Never throws.
    await trackFirstValue({
      event: 'questionnaire_created',
      organizationId,
      userId: ctx.user.id,
      properties: {
        questionnaireId: questionnaire.id,
        source: 'sample',
        totalQuestions: SAMPLE_QUESTIONNAIRE_QUESTIONS.length,
      },
    });

    revalidatePath(`/${organizationId}/questionnaire`);
    revalidatePath(`/${organizationId}/frameworks`);

    return { success: true as const, questionnaireId: questionnaire.id };
  });
