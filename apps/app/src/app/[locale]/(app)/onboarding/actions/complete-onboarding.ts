'use server';

import { authActionClientWithoutOrg } from '@/actions/safe-action';
import { POLICY_LANGUAGE_TO_ISO, steps } from '@/app/[locale]/(app)/setup/lib/constants';
import { onboardOrganization as onboardOrganizationTask } from '@/trigger/tasks/onboarding/onboard-organization';
import { auth } from '@/utils/auth';
import { sendWelcomeEmail } from '@matproof/email/lib/welcome';
import { db } from '@db/server';
import { tasks } from '@trigger.dev/sdk';
import { revalidatePath } from 'next/cache';
import { cookies, headers } from 'next/headers';
import { z } from 'zod';

// Self-serve onboarding asks only auditDeadline + budgetBand (plus the connect
// step). Every profile field is optional: the user answers them later in
// "Complete your profile", and onboard-organization runs without them.
const onboardingCompletionSchema = z.object({
  organizationId: z.string(),
  auditDeadline: z.string().optional(),
  budgetBand: z.string().max(100).optional(),
  describe: z.string().max(300).optional(),
  industry: z.string().optional(),
  teamSize: z.string().optional(),
  cSuite: z
    .array(
      z.object({
        name: z.string(),
        title: z.string(),
      }),
    )
    .optional(),
  reportSignatory: z
    .object({
      fullName: z.string(),
      jobTitle: z.string(),
      email: z.string(),
    })
    .optional(),
  devices: z.string().optional(),
  authentication: z.string().optional(),
  software: z.string().optional(),
  customVendors: z
    .array(
      z.object({
        name: z.string(),
        website: z.string().optional(),
      }),
    )
    .optional(),
  workLocation: z.string().optional(),
  infrastructure: z.string().optional(),
  dataTypes: z.string().optional(),
  geo: z.string().optional(),
  // Human-friendly label from the picker; converted to ISO code before saving
  // (see POLICY_LANGUAGE_TO_ISO). The client sends a default derived from the
  // UI locale; 'en' when absent.
  policyLanguage: z
    .enum(['English', 'Deutsch', 'Français', 'Español', 'Nederlands', 'Italiano'])
    .optional(),
});

/** True when a value carries an answer worth saving as a Context row. */
function hasAnswer(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).some(
      (v) => typeof v === 'string' && v.trim().length > 0,
    );
  }
  return true;
}

export const completeOnboarding = authActionClientWithoutOrg
  .inputSchema(onboardingCompletionSchema)
  .metadata({
    name: 'complete-onboarding',
    track: {
      event: 'complete-onboarding',
      channel: 'server',
    },
  })
  .action(async ({ parsedInput, ctx }) => {
    try {
      // Verify user has access to this organization
      const member = await db.member.findFirst({
        where: {
          userId: ctx.user.id,
          organizationId: parsedInput.organizationId,
          deactivated: false,
        },
      });

      if (!member) {
        return {
          success: false,
          error: 'Access denied',
        };
      }

      // Ensure the newly onboarded org is the active org.
      // This prevents the "Setting up your organization" flow from accidentally using a previous org session.
      await auth.api.setActiveOrganization({
        headers: await headers(),
        body: {
          organizationId: parsedInput.organizationId,
        },
      });

      // Save every answered non-setup step to context. Setup answers
      // (frameworks, name, website) are stored by the setup action.
      const setupKeys = new Set<string>(['frameworkIds', 'organizationName', 'website']);
      const existingContext = await db.context.findMany({
        where: { organizationId: parsedInput.organizationId },
        select: { question: true },
      });
      const existingQuestions = new Set(existingContext.map((row) => row.question));
      const contextData = steps
        .filter((step) => {
          if (setupKeys.has(step.key)) return false;
          if (!(step.key in parsedInput)) return false;
          if (existingQuestions.has(step.question)) return false;
          return hasAnswer(parsedInput[step.key as keyof typeof parsedInput]);
        })
        .map((step) => ({
          question: step.question,
          answer:
            typeof parsedInput[step.key as keyof typeof parsedInput] === 'object'
              ? JSON.stringify(parsedInput[step.key as keyof typeof parsedInput])
              : (parsedInput[step.key as keyof typeof parsedInput] as string),
          tags: ['onboarding'],
          organizationId: parsedInput.organizationId,
        }));

      // Team size and identity provider are asked in /setup and stored on the
      // Organization. onboard-organization and the NIS2/DPIA profile read them
      // from Context, so mirror them there when no answer exists yet.
      const orgForContext = await db.organization.findUnique({
        where: { id: parsedInput.organizationId },
        select: { employeeCount: true, identityProvider: true },
      });
      const teamSizeQuestion = steps.find((step) => step.key === 'teamSize')?.question;
      if (
        teamSizeQuestion &&
        orgForContext?.employeeCount &&
        !existingQuestions.has(teamSizeQuestion) &&
        !contextData.some((row) => row.question === teamSizeQuestion)
      ) {
        contextData.push({
          question: teamSizeQuestion,
          answer: String(orgForContext.employeeCount),
          tags: ['onboarding'],
          organizationId: parsedInput.organizationId,
        });
      }
      const authQuestion = steps.find((step) => step.key === 'authentication')?.question;
      const providerLabel =
        orgForContext?.identityProvider === 'google-workspace'
          ? 'Google Workspace'
          : orgForContext?.identityProvider === 'microsoft-365'
            ? 'Microsoft 365'
            : null;
      if (
        authQuestion &&
        providerLabel &&
        !existingQuestions.has(authQuestion) &&
        !contextData.some((row) => row.question === authQuestion)
      ) {
        contextData.push({
          question: authQuestion,
          answer: providerLabel,
          tags: ['onboarding'],
          organizationId: parsedInput.organizationId,
        });
      }

      // Add customVendors to context if present (for vendor risk assessment with URLs)
      if (parsedInput.customVendors && parsedInput.customVendors.length > 0) {
        contextData.push({
          question: 'What are your custom vendors and their websites?',
          answer: JSON.stringify(parsedInput.customVendors),
          tags: ['onboarding'],
          organizationId: parsedInput.organizationId,
        });

        // Add custom vendors to GlobalVendors immediately (if they have URLs and don't exist)
        // This allows other organizations to benefit from user-contributed vendor data
        for (const vendor of parsedInput.customVendors) {
          if (vendor.website && vendor.website.trim()) {
            try {
              // Check if vendor with same name already exists in GlobalVendors
              const existingGlobalVendor = await db.globalVendors.findFirst({
                where: {
                  company_name: {
                    equals: vendor.name,
                    mode: 'insensitive',
                  },
                },
              });

              if (!existingGlobalVendor) {
                // Create new GlobalVendor entry (approved: false for review)
                await db.globalVendors.create({
                  data: {
                    website: vendor.website,
                    company_name: vendor.name,
                    approved: false,
                  },
                });
                console.log(`Added custom vendor to GlobalVendors: ${vendor.name}`);
              }
            } catch (error) {
              // Log but don't fail - GlobalVendors is a nice-to-have
              console.warn(`Failed to add vendor ${vendor.name} to GlobalVendors:`, error);
            }
          }
        }
      }

      if (contextData.length > 0) {
        await db.context.createMany({ data: contextData });
      }

      // Update organization to mark onboarding as complete. Persist the policy
      // language choice at the same time (defaults to 'en' if the user skipped
      // or came from an in-flight session that predates this step).
      const policyLanguageIso = parsedInput.policyLanguage
        ? POLICY_LANGUAGE_TO_ISO[parsedInput.policyLanguage]
        : 'en';
      const updatedOrg = await db.organization.update({
        where: { id: parsedInput.organizationId },
        data: {
          onboardingCompleted: true,
          policyLanguage: policyLanguageIso,
          // Also-generate-English defaults on when primary is non-English:
          // matches the common B2B pattern of local-language docs for staff +
          // English copies for international auditors.
          alsoGenerateEnglish: policyLanguageIso !== 'en',
          // Data only, for price research. Never changes this org's price.
          ...(parsedInput.budgetBand ? { budgetBand: parsedInput.budgetBand } : {}),
        },
      });

      // Welcome email (non-blocking). Lives here rather than in create-organization-minimal
      // because this is the true "your org is ready" moment — the user has chosen
      // frameworks, finished onboarding, and is about to see the dashboard.
      const isProduction = process.env.NEXT_PUBLIC_APP_ENV === 'production';
      const appUrl = isProduction
        ? 'https://app.matproof.com'
        : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

      const frameworkContext = await db.context.findFirst({
        where: {
          organizationId: parsedInput.organizationId,
          question: 'Which compliance frameworks do you need?',
        },
      });
      const frameworkIds = frameworkContext?.answer.split(', ') ?? [];
      // The context answer stores framework IDs (frk_…); the email needs the
      // names a customer recognises, in the order they picked them.
      const frameworkRows = await db.frameworkEditorFramework.findMany({
        where: { id: { in: frameworkIds } },
        select: { id: true, name: true },
      });
      const frameworkNames = frameworkIds
        .map((id) => frameworkRows.find((f) => f.id === id)?.name)
        .filter((n): n is string => !!n);

      sendWelcomeEmail({
        name: ctx.user.name || ctx.user.email?.split('@')[0] || 'there',
        email: ctx.user.email!,
        organizationName: updatedOrg.name,
        plan: updatedOrg.plan,
        frameworks: frameworkNames,
        dashboardUrl: `${appUrl}/${parsedInput.organizationId}`,
        locale: policyLanguageIso === 'de' ? 'de' : 'en',
      }).catch((err) => {
        console.error('[complete-onboarding] Welcome email failed:', err);
      });

      // AI scaffold (vendors, risks, tailored policies) runs in the background.
      // The dashboard shows "Preparing your policies" and never blocks on it.
      const handle = await tasks.trigger<typeof onboardOrganizationTask>(
        'onboard-organization',
        { organizationId: parsedInput.organizationId },
        { tags: [`org:${parsedInput.organizationId}`] },
      );

      // Update onboarding record with job ID
      await db.onboarding.update({
        where: {
          organizationId: parsedInput.organizationId,
        },
        data: { triggerJobId: handle.id },
      });

      // Set cookie for job tracking
      (await cookies()).set('publicAccessToken', handle.publicAccessToken);

      // Revalidate paths
      const headersList = await headers();
      let path = headersList.get('x-pathname') || headersList.get('referer') || '';
      path = path.replace(/\/[a-z]{2}\//, '/');

      revalidatePath(path);
      revalidatePath('/');
      revalidatePath(`/${parsedInput.organizationId}`);

      return {
        success: true,
        handle: handle.id,
        publicAccessToken: handle.publicAccessToken,
        organizationId: parsedInput.organizationId,
        redirectUrl: `/${parsedInput.organizationId}/`,
      };
    } catch (error) {
      console.error('Error completing onboarding:', error);

      if (error instanceof Error) {
        return {
          success: false,
          error: error.message,
        };
      }

      return {
        success: false,
        error: 'Failed to complete onboarding',
      };
    }
  });
