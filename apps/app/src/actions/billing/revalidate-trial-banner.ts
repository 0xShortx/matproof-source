'use server';

import { trialBannerTag } from '@/lib/trial-banner-cache';
import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { updateTag } from 'next/cache';
import { headers } from 'next/headers';

/**
 * Drop the cached Stripe lookup behind the trial banner for one org.
 * Called once when the user returns from the Stripe billing portal.
 * Members only; no Stripe call here (the next render makes at most one).
 */
export async function revalidateTrialBannerAction(organizationId: string): Promise<boolean> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id || !organizationId) return false;

  const member = await db.member.findFirst({
    where: { userId: session.user.id, organizationId, deactivated: false },
    select: { id: true },
  });
  if (!member) return false;

  updateTag(trialBannerTag(organizationId));
  return true;
}
