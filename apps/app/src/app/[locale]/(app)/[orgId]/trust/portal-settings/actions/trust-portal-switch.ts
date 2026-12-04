'use server';

import { authActionClient } from '@/actions/safe-action';
import { trackFirstValue } from '@/lib/getting-started/track-first-value';
import { db } from '@db/server';
import { Prisma } from '@prisma/client';
import { noTrustToggleOn, trustTogglesForFrameworkNames } from '@matproof/utils/trust-frameworks';
import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';

const trustPortalSwitchSchema = z.object({
  enabled: z.boolean(),
  contactEmail: z.string().email().optional().or(z.literal('')),
  primaryColor: z.string().optional(),
});

/**
 * Create a URL-friendly slug from organization name
 */
const slugifyOrganizationName = (name: string): string => {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  return cleaned.slice(0, 60);
};

/**
 * Ensure organization has a friendlyUrl, create one if missing
 */
const ensureFriendlyUrl = async (params: {
  organizationId: string;
  organizationName: string;
}): Promise<string> => {
  const { organizationId, organizationName } = params;

  const current = await db.trust.findUnique({
    where: { organizationId },
    select: { friendlyUrl: true },
  });

  if (current?.friendlyUrl) return current.friendlyUrl;

  const baseCandidate =
    slugifyOrganizationName(organizationName) || `org-${organizationId.slice(-8)}`;

  for (let i = 0; i < 50; i += 1) {
    const candidate = i === 0 ? baseCandidate : `${baseCandidate}-${i + 1}`;

    const taken = await db.trust.findUnique({
      where: { friendlyUrl: candidate },
      select: { organizationId: true },
    });

    if (taken && taken.organizationId !== organizationId) continue;

    try {
      await db.trust.upsert({
        where: { organizationId },
        update: { friendlyUrl: candidate },
        create: { organizationId, friendlyUrl: candidate },
      });
      return candidate;
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        continue;
      }
      throw error;
    }
  }

  return organizationId;
};

export const trustPortalSwitchAction = authActionClient
  .inputSchema(trustPortalSwitchSchema)
  .metadata({
    name: 'trust-portal-switch',
    track: {
      event: 'trust-portal-switch',
      channel: 'server',
    },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { enabled, contactEmail, primaryColor } = parsedInput;
    const { activeOrganizationId } = ctx.session;

    if (!activeOrganizationId) {
      throw new Error('No active organization');
    }

    try {
      // Get organization name for friendlyUrl generation
      const org = await db.organization.findUnique({
        where: { id: activeOrganizationId },
        select: { name: true },
      });

      if (!org) {
        throw new Error('Organization not found');
      }

      // Ensure friendlyUrl exists when enabling the portal
      if (enabled) {
        await ensureFriendlyUrl({
          organizationId: activeOrganizationId,
          organizationName: org.name,
        });

        // Validate: any framework marked 'compliant' must have a certificate uploaded
        const trustRecord = await db.trust.findUnique({
          where: { organizationId: activeOrganizationId },
        });

        if (trustRecord) {
          const frameworkChecks = [
            { status: trustRecord.soc2type1_status, enabled: trustRecord.soc2type1, framework: 'soc2_type1', label: 'SOC 2 Type I' },
            { status: trustRecord.soc2type2_status, enabled: trustRecord.soc2type2, framework: 'soc2_type2', label: 'SOC 2 Type II' },
            { status: trustRecord.iso27001_status, enabled: trustRecord.iso27001, framework: 'iso_27001', label: 'ISO 27001' },
            { status: trustRecord.iso42001_status, enabled: trustRecord.iso42001, framework: 'iso_42001', label: 'ISO 42001' },
            { status: trustRecord.gdpr_status, enabled: trustRecord.gdpr, framework: 'gdpr', label: 'GDPR' },
            { status: trustRecord.hipaa_status, enabled: trustRecord.hipaa, framework: 'hipaa', label: 'HIPAA' },
            { status: trustRecord.pci_dss_status, enabled: trustRecord.pci_dss, framework: 'pci_dss', label: 'PCI DSS' },
            { status: trustRecord.nen7510_status, enabled: trustRecord.nen7510, framework: 'nen_7510', label: 'NEN 7510' },
            { status: trustRecord.iso9001_status, enabled: trustRecord.iso9001, framework: 'iso_9001', label: 'ISO 9001' },
          ];

          const compliantWithoutCert: string[] = [];
          const compliantFrameworks = frameworkChecks.filter(
            (f) => f.enabled && f.status === 'compliant',
          );

          if (compliantFrameworks.length > 0) {
            const certificates = await db.trustResource.findMany({
              where: {
                organizationId: activeOrganizationId,
                framework: { in: compliantFrameworks.map((f) => f.framework) as any },
              },
              select: { framework: true },
            });

            const certSet = new Set(certificates.map((c) => c.framework));
            for (const fw of compliantFrameworks) {
              if (!certSet.has(fw.framework as any)) {
                compliantWithoutCert.push(fw.label);
              }
            }
          }

          if (compliantWithoutCert.length > 0) {
            throw new Error(
              `Cannot publish trust portal: ${compliantWithoutCert.join(', ')} ` +
              `marked as compliant without an uploaded certificate. ` +
              `Please upload certification documents or change the status before publishing.`,
            );
          }
        }
      }

      // Update Trust table
      await db.trust.upsert({
        where: {
          organizationId: activeOrganizationId,
        },
        update: {
          status: enabled ? 'published' : 'draft',
          contactEmail: contactEmail === '' ? null : contactEmail,
        },
        create: {
          organizationId: activeOrganizationId,
          status: enabled ? 'published' : 'draft',
          contactEmail: contactEmail === '' ? null : contactEmail,
        },
      });

      // First publish of a never-configured portal: every framework switch is
      // still at its default (off), so the public page would show no
      // frameworks. Turn on the switches for the frameworks the org works on.
      // Once any switch is on, the owner's settings are left alone.
      if (enabled) {
        const trustNow = await db.trust.findUnique({
          where: { organizationId: activeOrganizationId },
        });
        if (trustNow && noTrustToggleOn(trustNow as unknown as Record<string, unknown>)) {
          const instances = await db.frameworkInstance.findMany({
            where: { organizationId: activeOrganizationId },
            select: { framework: { select: { name: true } } },
          });
          const toggles = trustTogglesForFrameworkNames(
            instances.map((instance) => instance.framework.name),
          );
          if (toggles.length > 0) {
            await db.trust.update({
              where: { organizationId: activeOrganizationId },
              data: Object.fromEntries(toggles.map((field) => [field, true])),
            });
          }
        }
      }

      // Update Organization table with primaryColor if provided
      if (primaryColor !== undefined) {
        await db.organization.update({
          where: {
            id: activeOrganizationId,
          },
          data: {
            primaryColor: primaryColor === '' ? null : primaryColor,
          },
        });
      }

      if (enabled) {
        // Funnel: trust_portal_enabled + first_value (once per org). Never throws.
        await trackFirstValue({
          event: 'trust_portal_enabled',
          organizationId: activeOrganizationId,
          userId: ctx.user.id,
        });
      }

      revalidatePath(`/${activeOrganizationId}/trust`);
      revalidatePath(`/${activeOrganizationId}/trust/portal-settings`);
      revalidatePath(`/${activeOrganizationId}/frameworks`);
      revalidateTag(`organization_${activeOrganizationId}`, 'max');

      return {
        success: true,
      };
    } catch (error) {
      console.error(error);
      throw new Error('Failed to update trust portal settings');
    }
  });
