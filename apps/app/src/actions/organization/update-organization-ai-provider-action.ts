'use server';

import { db } from '@db/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { headers } from 'next/headers';
import { authActionClient } from '../safe-action';
import { organizationAiProviderSchema } from '../schema';

/**
 * Which provider runs this organisation's AI features when Confidential AI
 * Mode is off: `standard` (OpenAI + Anthropic, US) or `mistral` (Mistral,
 * Paris). Read by resolveAiRouting() on every AI call, so the change applies
 * to the next request without a redeploy.
 */
export const updateOrganizationAiProviderAction = authActionClient
  .inputSchema(organizationAiProviderSchema)
  .metadata({
    name: 'update-organization-ai-provider',
    track: {
      event: 'update-organization-ai-provider',
      channel: 'server',
    },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { aiProvider } = parsedInput;
    const { activeOrganizationId } = ctx.session;

    if (!activeOrganizationId) {
      throw new Error('No active organization');
    }

    try {
      await db.organization.update({
        where: { id: activeOrganizationId },
        data: { aiProvider },
      });

      const headersList = await headers();
      let path = headersList.get('x-pathname') || headersList.get('referer') || '';
      path = path.replace(/\/[a-z]{2}\//, '/');

      revalidatePath(path);
      revalidateTag(`organization_${activeOrganizationId}`, 'max');

      return { success: true, aiProvider };
    } catch (error) {
      console.error(error);
      throw new Error('Failed to update AI provider setting');
    }
  });
