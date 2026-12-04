'use server';

import { trackFirstValue } from '@/lib/getting-started/track-first-value';
import { sendPublishAllPoliciesEmail } from '@/trigger/tasks/email/publish-all-policies-email';
import { PolicyStatus, Role } from '@db';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { authActionClient } from '../safe-action';
import { snapshotPolicyOnPublish } from './lib/snapshot-policy-version';
import {
  isOnboardingJobRunning,
  selectCorePolicyIds,
} from '@/trigger/tasks/onboarding/core-policies';

const publishAllPoliciesSchema = z.object({
  organizationId: z.string(),
  /**
   * 'core' publishes only the core policies the onboarding job tailors first
   * (selectCorePolicyIds). While that job still runs, 'core' is applied
   * whatever the caller sends: the other drafts are still generic templates.
   */
  scope: z.enum(['all', 'core']).optional(),
});

export const publishAllPoliciesAction = authActionClient
  .inputSchema(publishAllPoliciesSchema)
  .metadata({
    name: 'publish-all-policies',
    track: {
      event: 'publish-all-policies',
      description: 'Publish All Policies',
      channel: 'server',
    },
  })
  .action(async ({ ctx, parsedInput }) => {
    const { user, session } = ctx;

    if (!user) {
      return {
        success: false,
        error: 'Not authorized',
      };
    }

    if (!session.activeOrganizationId) {
      return {
        success: false,
        error: 'Not authorized',
      };
    }

    const member = await db.member.findFirst({
      where: {
        userId: user.id,
        organizationId: parsedInput.organizationId,
        deactivated: false,
      },
    });

    if (!member) {
      return {
        success: false,
        error: 'Not authorized',
      };
    }

    // Check if user is an owner
    if (!member.role.includes('owner')) {
      console.log('[publish-all-policies] User is not an owner');
      return {
        success: false,
        error: 'Only organization owners can publish all policies',
      };
    }

    try {
      const [onboarding, org] = await Promise.all([
        db.onboarding.findUnique({
          where: { organizationId: parsedInput.organizationId },
          select: { triggerJobId: true, triggerJobCompleted: true },
        }),
        db.organization.findUnique({
          where: { id: parsedInput.organizationId },
          select: { createdAt: true },
        }),
      ]);
      const coreOnly =
        parsedInput.scope === 'core' ||
        isOnboardingJobRunning({
          triggerJobId: onboarding?.triggerJobId,
          triggerJobCompleted: !!onboarding?.triggerJobCompleted,
          orgCreatedAt: org?.createdAt,
        });

      let coreIds: string[] | null = null;
      if (coreOnly) {
        // Same list and rule as the onboarding job (getOrganizationContext).
        const allPolicies = await db.policy.findMany({
          where: { organizationId: parsedInput.organizationId },
          select: { id: true, name: true },
        });
        coreIds = selectCorePolicyIds(allPolicies);
      }

      const policies = await db.policy.findMany({
        where: {
          organizationId: parsedInput.organizationId,
          status: PolicyStatus.draft,
          ...(coreIds ? { id: { in: coreIds } } : {}),
        },
      });

      if (!policies || policies.length === 0) {
        return {
          success: false,
          error: 'No policies found',
        };
      }

      for (const policy of policies) {
        try {
          // Snapshot a PolicyVersion + flip to published atomically. The
          // outer query already filters to `draft`, so each policy genuinely
          // transitions draft→published and mints v1. The helper's content
          // idempotency guard prevents duplicate versions on any re-run.
          await db.$transaction(async (tx) => {
            // Same row lock as the onboarding job's tailored write
            // (updatePolicyInDatabase), so publish and tailoring never
            // interleave on one policy.
            await tx.$queryRaw`SELECT 1 FROM "Policy" WHERE id = ${policy.id} FOR UPDATE`;
            return snapshotPolicyOnPublish(tx, {
              policyId: policy.id,
              organizationId: parsedInput.organizationId,
              publishedById: member.id,
              extraPolicyData: {
                assigneeId: member.id,
                reviewDate: new Date(new Date().setDate(new Date().getDate() + 90)),
              },
            });
          });
        } catch (policyError) {
          console.error(`[publish-all-policies] Failed to update policy ${policy.id}:`, {
            error: policyError,
            policyId: policy.id,
            policyName: policy.name,
            memberId: member.id,
            organizationId: parsedInput.organizationId,
          });
          throw policyError; // Re-throw to be caught by outer catch block
        }
      }

      // Get organization info and all members to send emails
      const organization = await db.organization.findUnique({
        where: { id: parsedInput.organizationId },
        select: { name: true, locale: true },
      });

      const members = await db.member.findMany({
        where: {
          organizationId: parsedInput.organizationId,
          isActive: true,
          deactivated: false,
          OR: [{ role: { contains: Role.employee } }, { role: { contains: Role.contractor } }],
        },
        include: {
          user: {
            select: {
              email: true,
              name: true,
            },
          },
        },
      });

      // Trigger email tasks for all employees using batchTrigger
      const emailPayloads = members
        .filter((orgMember) => orgMember.user.email)
        .map((orgMember) => ({
          payload: {
            email: orgMember.user.email,
            userName: orgMember.user.name || 'there',
            organizationName: organization?.name || 'Your organization',
            organizationId: parsedInput.organizationId,
            locale: (organization?.locale ?? 'en') as 'en' | 'de',
          },
        }));

      if (emailPayloads.length > 0) {
        try {
          await sendPublishAllPoliciesEmail.batchTrigger(emailPayloads);
        } catch (emailError) {
          console.error('[publish-all-policies] Failed to trigger bulk emails:', emailError);
          // Don't throw - the policies are published successfully
        }
      }

      // Funnel: policies_published + first_value (once per org). Never throws.
      await trackFirstValue({
        event: 'policies_published',
        organizationId: parsedInput.organizationId,
        userId: user.id,
        properties: {
          count: policies.length,
          source: coreOnly ? 'publish-core' : 'publish-all',
        },
      });

      revalidatePath(`/${parsedInput.organizationId}/policies`);
      revalidatePath(`/${parsedInput.organizationId}/frameworks`);
      revalidatePath(`/${parsedInput.organizationId}/questionnaire`);
      return {
        success: true,
      };
    } catch (error) {
      console.error('[publish-all-policies] Error in publish all policies action:', {
        error,
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined,
        userId: user?.id,
        memberId: member?.id,
        organizationId: parsedInput.organizationId,
      });

      return {
        success: false,
        error: 'Failed to publish all policies',
      };
    }
  });
