'use server';

import { authWithOrgAccessClient } from '@/actions/safe-action';
import {
  POLICY_LANGUAGE_TO_ISO,
  PROFILE_STEP_KEYS,
  steps,
} from '@/app/[locale]/(app)/setup/lib/constants';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const schema = z.object({
  organizationId: z.string().min(1),
  key: z.enum(PROFILE_STEP_KEYS),
  // String answers as-is; objects/arrays (cSuite, reportSignatory) as JSON,
  // the same shape complete-onboarding writes.
  answer: z.string().min(1).max(5000),
  customVendors: z
    .array(z.object({ name: z.string().min(1), website: z.string().optional() }))
    .max(100)
    .optional(),
});

/**
 * "Complete your profile": saves one onboarding question that self-serve
 * onboarding no longer asks, as the Context row onboard-organization and the
 * NIS2 / DPIA profile already read.
 */
export const saveProfileAnswer = authWithOrgAccessClient
  .inputSchema(schema)
  .metadata({
    name: 'save-profile-answer',
    track: { event: 'save-profile-answer', channel: 'server' },
  })
  .action(async ({ parsedInput }) => {
    const { organizationId, key, answer, customVendors } = parsedInput;
    const question = steps.find((step) => step.key === key)?.question;
    if (!question) return { success: false, error: 'Unknown question' };

    const upsert = async (q: string, a: string) => {
      const existing = await db.context.findFirst({
        where: { organizationId, question: q },
        select: { id: true },
      });
      if (existing) {
        await db.context.update({ where: { id: existing.id }, data: { answer: a } });
      } else {
        await db.context.create({
          data: { organizationId, question: q, answer: a, tags: ['onboarding'] },
        });
      }
    };

    await upsert(question, answer);

    if (key === 'software' && customVendors && customVendors.length > 0) {
      await upsert('What are your custom vendors and their websites?', JSON.stringify(customVendors));
    }

    if (key === 'policyLanguage') {
      const iso = POLICY_LANGUAGE_TO_ISO[answer];
      if (iso) {
        await db.organization.update({
          where: { id: organizationId },
          data: { policyLanguage: iso, alsoGenerateEnglish: iso !== 'en' },
        });
      }
    }

    revalidatePath(`/${organizationId}/settings/context-hub`);
    return { success: true };
  });
