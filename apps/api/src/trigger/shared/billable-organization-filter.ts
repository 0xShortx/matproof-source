import type { Prisma } from '@matproof/db';

/**
 * Prisma filter for organizations that should still receive scheduled work.
 *
 * Mirrors the wall in `apps/app/src/app/[locale]/(app)/[orgId]/layout.tsx`:
 * a user loses the product when an admin revokes `hasAccess`, or when the
 * trial ended and no card was collected. Note the trial wall never flips
 * `hasAccess` — an abandoned trial org keeps `hasAccess: true` forever — so a
 * filter on that flag alone is not enough.
 *
 * Without this filter, every connection a trial user ever made keeps producing
 * daily Trigger.dev runs long after the org stopped using Matproof.
 */
export function billableOrganizationFilter(now: Date = new Date()): Prisma.OrganizationWhereInput {
  return {
    hasAccess: true,
    // Demo sandboxes never run scheduled work (no credentials, no customer).
    isDemo: false,
    OR: [
      // Never put on a trial (admin-provisioned, enterprise).
      { trialEndsAt: null },
      // Trial still running.
      { trialEndsAt: { gt: now } },
      // Trial converted, or card added early.
      { billing: { cardCollected: true } },
      // Sentinel customers pay through PentestSubscription, which never
      // writes OrganizationBilling.cardCollected.
      { pentestSubscription: { status: 'active' } },
    ],
  };
}
