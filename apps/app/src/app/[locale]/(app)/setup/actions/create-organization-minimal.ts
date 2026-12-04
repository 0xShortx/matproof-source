'use server';

import { initializeOrganization } from '@/actions/organization/lib/initialize-organization';
import { authActionClientWithoutOrg } from '@/actions/safe-action';
import { readTrackingCookie, recordAdsConversion } from '@/lib/ads-attribution';
import { createTrainingVideoEntries } from '@/lib/db/employee';
import { getSelfServePlan, parseTeamSize } from '@/lib/pricing';
import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';

// Minimal schema. teamSize + identityProvider are optional so the action
// keeps working with a setup form that does not send them yet.
// productIntent mirrors the landing page's ?product= param.
const minimalOrgSchema = z.object({
  frameworkIds: z.array(z.string()).min(1, 'Please select at least one framework'),
  organizationName: z.string().min(2, 'Organization name must be at least 2 characters'),
  // Optional: the /setup website step has a Skip button. Empty string = skipped.
  website: z.union([z.string().url('Please enter a valid URL'), z.literal('')]).optional(),
  teamSize: z.union([z.string(), z.number()]).optional(),
  identityProvider: z.enum(['google-workspace', 'microsoft-365', 'other']).optional(),
  productIntent: z.string().optional(),
});

/**
 * ?product=pentest keeps the legacy path (no-card app trial, pentest
 * checkout). Read from the input, falling back to the referer for a setup
 * form that does not send productIntent.
 */
function isPentestIntent(productIntent: string | undefined, referer: string | null): boolean {
  if (productIntent) return productIntent === 'pentest';
  if (!referer) return false;
  try {
    return new URL(referer).searchParams.get('product') === 'pentest';
  } catch {
    return false;
  }
}

/** Where the setup form should send the user after this action. */
function nextPathFor(org: { id: string; hasAccess: boolean; onboardingCompleted: boolean }, pentest: boolean) {
  if (pentest) return `/upgrade/${org.id}/pentest`;
  // Card-upfront: no access until Stripe Checkout succeeds.
  if (!org.hasAccess) return `/upgrade/${org.id}`;
  return org.onboardingCompleted ? `/${org.id}` : `/onboarding/${org.id}`;
}

export const createOrganizationMinimal = authActionClientWithoutOrg
  .inputSchema(minimalOrgSchema)
  .metadata({
    name: 'create-organization-minimal',
    track: {
      event: 'create-organization-minimal',
      channel: 'server',
    },
  })
  .action(async ({ parsedInput, ctx }) => {
    try {
      const session = await auth.api.getSession({
        headers: await headers(),
      });

      if (!session) {
        return {
          success: false,
          error: 'Not authorized.',
        };
      }

      // Guard: if user already has an incomplete org, return it instead of creating a duplicate
      const existingMember = await db.member.findFirst({
        where: {
          userId: session.user.id,
          organization: {
            onboardingCompleted: false,
          },
        },
        include: {
          organization: true,
        },
      });

      const requestHeaders = await headers();
      const pentest = isPentestIntent(parsedInput.productIntent, requestHeaders.get('referer'));

      if (existingMember) {
        // Set existing org as active
        await auth.api.setActiveOrganization({
          headers: await headers(),
          body: {
            organizationId: existingMember.organizationId,
          },
        });

        return {
          success: true,
          organizationId: existingMember.organizationId,
          redirectTo: nextPathFor(existingMember.organization, pentest),
        };
      }

      // Check if user email domain is matproof.com
      const userEmail = session.user.email;
      const isMatproofEmail = userEmail?.endsWith('@matproof.com') ?? false;

      const employeeCount = parseTeamSize(parsedInput.teamSize);
      const frameworkCount = new Set(parsedInput.frameworkIds).size;

      // Self-serve compliance signup = card-upfront trial (plan Decisions §3):
      // no app trial, no access until Stripe Checkout (14-day trial, €0 today)
      // succeeds; the webhook / handle-success then sets hasAccess,
      // trialEndsAt (from Stripe trial_end) and the plan.
      // Enterprise-sized orgs are stored as 'professional' (the largest
      // self-serve plan); the upgrade page shows "Talk to us" for them.
      const selfServePlan = getSelfServePlan({ employeeCount, frameworkCount });
      const plan = pentest
        ? 'starter'
        : selfServePlan === 'enterprise'
          ? 'professional'
          : selfServePlan;

      // ?product=pentest keeps the legacy no-card 14-day app trial unchanged.
      const trialEndsAt = pentest ? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) : null;

      // First-touch ad attribution from the landing-site cookie (if any).
      const attribution = await readTrackingCookie();

      // Create a new organization
      const newOrg = await db.organization.create({
        data: {
          name: parsedInput.organizationName,
          website: parsedInput.website || null,
          onboardingCompleted: false,
          plan,
          trialEndsAt,
          ...(employeeCount !== null && { employeeCount }),
          ...(parsedInput.identityProvider && { identityProvider: parsedInput.identityProvider }),
          ...(attribution && { attribution }),
          // Pentest path: full access during its no-card trial (unchanged).
          // Compliance path: access starts with the card trial.
          hasAccess: pentest,
          members: {
            create: {
              userId: session.user.id,
              role: 'owner',
            },
          },
          // Only save the context for frameworkIds (we need this for later)
          context: {
            create: {
              question: 'Which compliance frameworks do you need?',
              answer: parsedInput.frameworkIds.join(', '),
              tags: ['onboarding'],
            },
          },
        },
      });

      const orgId = newOrg.id;

      // Google Ads `trial_start`: for the compliance path it is recorded at
      // checkout success (apps/api plan-billing + Stripe webhook), when the
      // card trial really starts. The pentest path keeps it here (no-op
      // unless the attribution carries a click ID; never throws).
      if (pentest) {
        await recordAdsConversion({
          organizationId: orgId,
          eventName: 'trial_start',
          sourceId: orgId,
          valueCents: 10_000, // €100 proxy value for a started trial
          attribution,
        });
      }

      // Get the member that was created with the organization (the owner)
      const ownerMember = await db.member.findFirst({
        where: {
          userId: session.user.id,
          organizationId: orgId,
        },
      });

      // Create training video completion entries for the owner
      if (ownerMember) {
        await createTrainingVideoEntries(ownerMember.id);
      }

      // Create onboarding record for new org
      await db.onboarding.create({
        data: {
          organizationId: orgId,
          triggerJobCompleted: false,
        },
      });

      // Initialize frameworks - this sets up the structure immediately
      if (parsedInput.frameworkIds && parsedInput.frameworkIds.length > 0) {
        await initializeOrganization({
          frameworkIds: parsedInput.frameworkIds,
          organizationId: orgId,
        });
      }

      // Set new org as active
      await auth.api.setActiveOrganization({
        headers: await headers(),
        body: {
          organizationId: orgId,
        },
      });

      // Revalidate paths
      const headersList = requestHeaders;
      let path = headersList.get('x-pathname') || headersList.get('referer') || '';
      path = path.replace(/\/[a-z]{2}\//, '/');

      revalidatePath(path);
      revalidatePath('/');
      revalidatePath('/setup');

      // NO JOB TRIGGERS - that happens after payment in complete-onboarding

      return {
        success: true,
        organizationId: orgId,
        redirectTo: nextPathFor(newOrg, pentest),
      };
    } catch (error) {
      console.error('Error during minimal organization creation:', error);

      if (error instanceof Error) {
        return {
          success: false,
          error: error.message,
        };
      }

      return {
        success: false,
        error: 'Failed to create organization',
      };
    }
  });
