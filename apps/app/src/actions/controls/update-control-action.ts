'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';
import { optionalDateString, withDateOrder } from '@/lib/schemas/dates';

/**
 * Edits the fields of a control that a human owns.
 *
 * Until now the control detail page had no form at all: it rendered five tabs
 * and a Delete button, so the page a customer landed on from their own control
 * list was read-only. This is the write path behind the Overview tab.
 *
 * Review dates go through `optionalDateString()` like every other user-entered
 * date. `nextReviewDate` must not precede `lastReviewDate`, because a control
 * reviewed in March cannot be due again in February of the same year.
 */
const updateControlSchema = withDateOrder(
  z.object({
    id: z.string().min(1),
    name: z.string().min(1, { message: 'Name is required' }).max(200),
    description: z.string().min(1, { message: 'Description is required' }),
    lastReviewDate: optionalDateString(),
    nextReviewDate: optionalDateString(),
  }),
  [
    {
      start: 'lastReviewDate',
      end: 'nextReviewDate',
      startLabel: 'Last review',
      endLabel: 'Next review',
    },
  ],
);

export const updateControlAction = authActionClient
  .inputSchema(updateControlSchema)
  .metadata({
    name: 'update-control',
    track: {
      event: 'update-control',
      channel: 'server',
    },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { id, name, description, lastReviewDate, nextReviewDate } = parsedInput;
    const {
      session: { activeOrganizationId },
      user,
    } = ctx;

    if (!user.id || !activeOrganizationId) {
      throw new Error('Invalid user input');
    }

    try {
      // organizationId in the where clause, not just the id. A control id is
      // guessable enough that the tenant check belongs in the query, not in a
      // separate read before it.
      const result = await db.control.updateMany({
        where: { id, organizationId: activeOrganizationId, deletedAt: null },
        data: {
          name,
          description,
          // Empty string clears the date. undefined leaves it untouched, which
          // is what a partial save from one blurred field needs.
          lastReviewDate:
            lastReviewDate === undefined
              ? undefined
              : lastReviewDate
                ? new Date(lastReviewDate)
                : null,
          nextReviewDate:
            nextReviewDate === undefined
              ? undefined
              : nextReviewDate
                ? new Date(nextReviewDate)
                : null,
        },
      });

      if (result.count === 0) {
        return { success: false as const, error: 'Control not found' };
      }

      const headersList = await headers();
      let path = headersList.get('x-pathname') || headersList.get('referer') || '';
      path = path.replace(/\/[a-z]{2}\//, '/');
      revalidatePath(path);

      return { success: true as const };
    } catch (error) {
      console.error('Failed to update control:', error);
      return { success: false as const, error: 'Failed to update control' };
    }
  });
