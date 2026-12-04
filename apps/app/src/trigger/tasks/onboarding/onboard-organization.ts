import { db } from '@db/server';
import { sendAiClassificationCompleteEmail } from '@matproof/email';
import { logger, metadata, queue, tags, task, tasks } from '@trigger.dev/sdk';
import { triggerApiTask } from '@/lib/trigger-api-client';
import axios from 'axios';
import { generateAuditorContentTask } from '../auditor/generate-auditor-content';
import { generateRiskMitigationsForOrg } from './generate-risk-mitigation';
import { generateVendorMitigationsForOrg } from './generate-vendor-mitigation';
import {
  createRisks,
  createVendors,
  extractVendorsFromContext,
  getOrganizationContext,
  updateOrganizationPolicies,
} from './onboard-organization-helpers';
import { companyProfileFromContext, emptyProfileFields } from './company-profile-from-context';
import { splitCorePolicies } from './core-policies';
import type { SupportedLocale } from '../../lib/locale-prompts';

// v4 queues must be declared in advance
const onboardOrgQueue = queue({ name: 'onboard-organization', concurrencyLimit: 50 });

export const onboardOrganization = task({
  id: 'onboard-organization',
  queue: onboardOrgQueue,
  // Failures retry silently with backoff (a transient AI/provider error
  // usually clears in a minute). The user never sees an error: the tracker
  // shows "Preparing your policies" and recover-onboarding reports to Sentry.
  retry: {
    maxAttempts: 3,
    minTimeoutInMs: 10_000,
    maxTimeoutInMs: 120_000,
    factor: 2,
    randomize: true,
  },
  // Runs once all retries failed. Mark the job as finished so the
  // questionnaire publish gate (and publish-all's core-only rule) do not stay
  // locked for 2 hours. recover-onboarding may still restart the job; it
  // sets triggerJobCompleted back to false for the new run.
  onFailure: async ({ payload }) => {
    try {
      await db.onboarding.update({
        where: { organizationId: payload.organizationId },
        data: { triggerJobCompleted: true },
      });
    } catch (error) {
      logger.error('Failed to mark failed onboarding job as finished', {
        organizationId: payload.organizationId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  },
  run: async (payload: { organizationId: string }) => {
    await tags.add([`org:${payload.organizationId}`]);

    logger.info(`Start onboarding organization ${payload.organizationId}`);

    // Initialize metadata for real-time tracking
    metadata.set('currentStep', 'Researching Vendors...');
    metadata.set('vendors', false);
    metadata.set('risk', false);
    metadata.set('policies', false);

    try {
      // Get organization context
      const {
        organization,
        questionsAndAnswers,
        policies,
      }: Awaited<ReturnType<typeof getOrganizationContext>> = await getOrganizationContext(
        payload.organizationId,
      );
      // Language for AI-generated content (policies, risk assessments, reports).
      // Reads organization.policyLanguage (set during onboarding), which is
      // distinct from organization.locale (UI language). An international team
      // may run the app in English but need German policies for local legal.
      const supportedLocales: SupportedLocale[] = ['en', 'de', 'fr', 'es', 'nl', 'it'];
      const orgAny = organization as any;
      const candidateLocale: string | undefined = orgAny?.policyLanguage ?? orgAny?.locale;
      const orgLocale: SupportedLocale =
        candidateLocale && supportedLocales.includes(candidateLocale as SupportedLocale)
          ? (candidateLocale as SupportedLocale)
          : 'en';

      const policyList = policies ?? [];
      // Initialize policy metadata immediately so UI can reflect pending status
      if (policyList.length > 0) {
        metadata.set('policiesTotal', policyList.length);
        metadata.set('policiesCompleted', 0);
        metadata.set('policiesRemaining', policyList.length);
        metadata.set(
          'policiesInfo',
          policyList.map((policy) => ({ id: policy.id, name: policy.name })),
        );
        policyList.forEach((policy) => {
          metadata.set(`policy_${policy.id}_status`, 'queued');
        });
      } else {
        metadata.set('policiesTotal', 0);
        metadata.set('policiesCompleted', 0);
        metadata.set('policiesRemaining', 0);
        metadata.set('policiesInfo', []);
      }

      const frameworkInstances = await db.frameworkInstance.findMany({
        where: {
          organizationId: payload.organizationId,
        },
      });

      const frameworks = await db.frameworkEditorFramework.findMany({
        where: {
          id: {
            in: frameworkInstances.map((instance) => instance.frameworkId),
          },
        },
      });

      // Get owner
      const owner = await db.member.findFirst({
        where: {
          organizationId: payload.organizationId,
          role: {
            contains: 'owner',
          },
          deactivated: false,
        },
      });

      if (!owner) {
        logger.error(`Owner not found for organization ${payload.organizationId}`);
        throw new Error(`Owner not found for organization ${payload.organizationId}`);
      }

      // Update owner to also be an employee
      await db.member.update({
        where: {
          id: owner.id,
        },
        data: {
          role: 'owner,employee',
        },
      });

      // Assign owner to all tasks
      await db.task.updateMany({
        where: {
          organizationId: payload.organizationId,
        },
        data: {
          assigneeId: owner.id,
        },
      });

      // Update tasks to be quarterly
      await db.task.updateMany({
        where: {
          organizationId: payload.organizationId,
        },
        data: {
          frequency: 'quarterly',
        },
      });

      // Core policies first (about a minute). The questionnaire page unlocks
      // "Publish core policies and continue" as soon as Onboarding.policies is
      // true, so the user gets first value while vendors, risks and the other
      // policies are still being prepared. Onboarding.policies is an old
      // checklist flag that nothing else reads; it now means "core policies
      // tailored". A retry of this task skips the core step when it is set.
      const { core: corePolicies, rest: otherPolicies } = splitCorePolicies(policyList);
      const onboardingRow = await db.onboarding.findUnique({
        where: { organizationId: payload.organizationId },
        select: { policies: true },
      });
      if (!onboardingRow?.policies && corePolicies.length > 0) {
        metadata.set('currentStep', 'Tailoring core policies...');
        await updateOrganizationPolicies(
          payload.organizationId,
          questionsAndAnswers,
          frameworks,
          corePolicies.map((policy) => policy.id),
        );
      }
      await db.onboarding.update({
        where: { organizationId: payload.organizationId },
        data: { policies: true },
      });
      metadata.set('corePoliciesReady', true);
      metadata.set('currentStep', 'Researching Vendors...');

      // Extract vendors first so we can show them immediately
      const vendorData = await extractVendorsFromContext(questionsAndAnswers);

      // Track vendors immediately as "pending" before creation
      if (vendorData.length > 0) {
        metadata.set('vendorsTotal', vendorData.length);
        metadata.set('vendorsCompleted', 0);
        metadata.set('vendorsRemaining', vendorData.length);
        // Use temporary IDs based on index until we have real IDs
        metadata.set(
          'vendorsInfo',
          vendorData.map((v, index) => ({ id: `temp_${index}`, name: v.vendor_name })),
        );
        // Mark all as pending initially
        vendorData.forEach((_, index) => {
          metadata.set(`vendor_temp_${index}_status`, 'pending');
        });
      }

      // Create vendors (pass extracted data to avoid re-extraction)
      // Tracking is handled inside createVendors -> createVendorsFromData
      const vendors = await createVendors(questionsAndAnswers, payload.organizationId, vendorData);

      // Update tracking with real vendor IDs (tracking during creation uses temp IDs)
      if (vendors.length > 0) {
        metadata.set(
          'vendorsInfo',
          vendors.map((v) => ({ id: v.id, name: v.name })),
        );
        // Mark all created vendors as "assessing" since they need mitigation
        vendors.forEach((vendor) => {
          metadata.set(`vendor_${vendor.id}_status`, 'assessing');
        });
      }

      // Mark vendors step as complete in metadata (real-time)
      metadata.set('vendors', true);
      metadata.set('currentStep', 'Creating Risks...');

      // Fan-out vendor mitigations as separate jobs
      await tasks.trigger<typeof generateVendorMitigationsForOrg>(
        'generate-vendor-mitigations-for-org',
        {
          organizationId: payload.organizationId,
        },
      );

      // Create risks (tracking is handled inside createRisks)
      const risks = await createRisks(
        questionsAndAnswers,
        payload.organizationId,
        organization.name,
        orgLocale,
      );

      // Mark all created risks as "assessing" since they need mitigation
      if (risks.length > 0) {
        risks.forEach((risk) => {
          metadata.set(`risk_${risk.id}_status`, 'assessing');
        });
      }

      // Mark risks step as complete in metadata (real-time)
      metadata.set('risk', true);

      metadata.set('currentStep', 'Tailoring Policies...');

      // Fan-out risk mitigations as separate jobs
      await tasks.trigger<typeof generateRiskMitigationsForOrg>(
        'generate-risk-mitigations-for-org',
        {
          organizationId: payload.organizationId,
        },
      );

      // Tailor the remaining policies. If the user already published them, the
      // update-policy task writes the tailored text as a new version (see
      // decideTailoredWrite in core-policies.ts) and never undoes a publish.
      await updateOrganizationPolicies(
        payload.organizationId,
        questionsAndAnswers,
        frameworks,
        otherPolicies.map((policy) => policy.id),
      );

      // Mark policies step as complete in metadata (real-time)
      metadata.set('policies', true);
      metadata.set('currentStep', 'Finalizing...');

      // Mark onboarding as completed in metadata
      metadata.set('completed', true);

      // Mark onboarding as completed in database
      await db.onboarding.update({
        where: { organizationId: payload.organizationId },
        data: { triggerJobCompleted: true },
      });

      logger.info(`Created ${vendors.length} vendors`);
      logger.info(`Onboarding completed for organization ${payload.organizationId}`);
    } catch (error) {
      logger.error(`Error during onboarding for organization ${payload.organizationId}:`, {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }

    const organizationId = payload.organizationId;
    await db.onboarding.update({
      where: {
        organizationId,
      },
      data: { triggerJobId: null, triggerJobCompleted: true },
    });

    try {
      logger.info(`Revalidating path ${process.env.NEXT_PUBLIC_BETTER_AUTH_URL}/${organizationId}`);
      const revalidateResponse = await axios.post(
        `${process.env.NEXT_PUBLIC_BETTER_AUTH_URL}/api/revalidate/path`,
        {
          path: `${process.env.NEXT_PUBLIC_BETTER_AUTH_URL}/${organizationId}`,
          secret: process.env.REVALIDATION_SECRET,
          type: 'layout',
        },
      );

      if (!revalidateResponse.data?.revalidated) {
        logger.error(`Failed to revalidate path: ${revalidateResponse.statusText}`);
        logger.error(revalidateResponse.data);
      } else {
        logger.info('Revalidated path successfully');
      }
    } catch (err) {
      logger.error('Error revalidating path', { err });
    }

    // Generate auditor content in the background
    await tasks.trigger<typeof generateAuditorContentTask>('generate-auditor-content', {
      organizationId,
    });
    logger.info(`Triggered auditor content generation for organization ${organizationId}`);

    // Trigger NIS2 entity classification and GDPR DPIA generation
    const org = await db.organization.findFirst({
      where: { id: organizationId },
      select: { name: true, website: true },
    });
    // Onboarding answers live in Context rows (complete-onboarding.ts writes them).
    // Onboarding.companyDetails is not filled by the current flow and is only a
    // legacy fallback: reading it alone sent NIS2 + DPIA nothing but the name.
    const [onboardingData, contextRows, vendors] = await Promise.all([
      db.onboarding.findUnique({
        where: { organizationId },
        select: { companyDetails: true },
      }),
      db.context.findMany({
        where: { organizationId },
        select: { question: true, answer: true },
      }),
      db.vendor.findMany({
        where: { organizationId },
        select: { name: true },
        take: 50,
      }),
    ]);
    const profile = companyProfileFromContext(
      contextRows,
      onboardingData?.companyDetails as Record<string, unknown> | null,
    );
    const emptyFields = emptyProfileFields(profile);
    logger.info('Company profile for NIS2 + DPIA', {
      organizationId,
      emptyFields,
      vendorCount: vendors.length,
    });

    // Cross-project: NIS2 + GDPR DPIA live in the apps/api Trigger.dev project.
    triggerApiTask('nis2-entity-classification', {
      organizationId,
      organizationName: org?.name ?? '',
      industry: profile.industry,
      teamSize: profile.teamSize,
      description: profile.description,
      website: org?.website ?? null,
      dataTypes: profile.dataTypes,
      infrastructure: profile.infrastructure,
    }).catch((err) => logger.warn('Failed to trigger NIS2 classification', { err }));

    triggerApiTask('gdpr-dpia-generator', {
      organizationId,
      organizationName: org?.name ?? '',
      description: profile.description,
      industry: profile.industry,
      teamSize: profile.teamSize,
      dataTypes: profile.dataTypes,
      infrastructure: profile.infrastructure,
      vendorNames: vendors.map((vendor) => vendor.name).filter(Boolean),
    }).catch((err) => logger.warn('Failed to trigger GDPR DPIA generation', { err }));

    logger.info(`Triggered NIS2 + GDPR DPIA for organization ${organizationId}`);

    // Send email notification about AI classifications
    try {
      const ownerMember = await db.member.findFirst({
        where: { organizationId, role: { contains: 'owner' }, deactivated: false },
        include: { user: true },
      });

      if (ownerMember?.user?.email) {
        await sendAiClassificationCompleteEmail({
          name: ownerMember.user.name || 'there',
          email: ownerMember.user.email,
          organizationName: org?.name ?? '',
          classifications: [
            { label: 'NIS2 Entity Classification', result: 'Analysis in progress', confidence: 'Pending' },
            { label: 'GDPR Data Protection Impact Assessment', result: 'Generation in progress', confidence: 'Pending' },
            { label: 'DORA Vendor Criticality', result: 'Will run per vendor', confidence: 'Auto' },
            { label: 'BaFin MaRisk Outsourcing', result: 'Will run per vendor', confidence: 'Auto' },
          ],
          dashboardUrl: `${process.env.NEXT_PUBLIC_BETTER_AUTH_URL || 'https://app.matproof.com'}/${organizationId}/frameworks`,
        });
        logger.info(`Sent AI classification notification to ${ownerMember.user.email}`);
      }
    } catch (emailErr) {
      logger.warn('Failed to send AI classification email', { emailErr });
    }
  },
});
