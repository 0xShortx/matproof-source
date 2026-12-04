'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { MAX_EU_MEMBER_STATES, classifyDoraIncident } from '@/lib/incidents/dora-classifier';

const DATA_LOSS_VALUES = ['confidentiality', 'integrity', 'availability', 'authenticity'] as const;
const REPUTATIONAL_LEVELS = ['none', 'low', 'medium', 'high'] as const;

/**
 * Update an ICTIncident's DORA Art. 18 classification fields and
 * recompute the major-incident flag + reasons via the RTS classifier.
 *
 * Existing API + UI for the rest of the incident (severity, status,
 * timeline, BaFin fields) stay untouched. This action only writes the
 * DORA-specific fields added in `add_dora_incident_classification`.
 */
export const updateDoraClassificationAction = authActionClient
  .inputSchema(
    z.object({
      incidentId: z.string().min(1),
      affectedClientsEstimate: z.number().int().min(0).optional().nullable(),
      affectedTransactionsCount: z.number().int().min(0).optional().nullable(),
      affectedMemberStatesCount: z
        .number()
        .int()
        .min(0)
        .max(MAX_EU_MEMBER_STATES)
        .optional()
        .nullable(),
      serviceDowntimeMinutes: z.number().int().min(0).optional().nullable(),
      reputationalImpactLevel: z.enum(REPUTATIONAL_LEVELS).optional().nullable(),
      dataLossTypes: z.array(z.enum(DATA_LOSS_VALUES)).default([]),
      criticalServicesAffected: z.boolean().default(false),
      economicImpactDirectEur: z.number().min(0).optional().nullable(),
      economicImpactIndirectEur: z.number().min(0).optional().nullable(),
    }),
  )
  .metadata({
    name: 'update-dora-classification',
    track: { event: 'update-dora-classification', channel: 'server' },
  })
  .action(
    async ({ parsedInput, ctx }) => {
      const { session } = ctx;
      if (!session?.activeOrganizationId) {
        throw new Error('No active organization');
      }
      const organizationId = session.activeOrganizationId;

      const existing = await db.iCTIncident.findUnique({
        where: { id: parsedInput.incidentId },
        select: {
          id: true,
          organizationId: true,
          status: true,
          classifiedAt: true,
          bafinReportRequired: true,
          bafinInitialReportAt: true,
        },
      });
      if (!existing || existing.organizationId !== organizationId) {
        throw new Error('Incident not found');
      }

      const { isMajor, reasons } = classifyDoraIncident({
        affectedClientsEstimate: parsedInput.affectedClientsEstimate ?? null,
        affectedTransactionsCount: parsedInput.affectedTransactionsCount ?? null,
        affectedMemberStatesCount: parsedInput.affectedMemberStatesCount ?? null,
        serviceDowntimeMinutes: parsedInput.serviceDowntimeMinutes ?? null,
        reputationalImpactLevel: parsedInput.reputationalImpactLevel ?? null,
        dataLossTypes: parsedInput.dataLossTypes,
        criticalServicesAffected: parsedInput.criticalServicesAffected,
        economicImpactDirectEur: parsedInput.economicImpactDirectEur ?? null,
        economicImpactIndirectEur: parsedInput.economicImpactIndirectEur ?? null,
      });

      // Classifying an incident as major is what starts the DORA Art. 19 clock,
      // so the classification result has to drive the reporting state too.
      // Previously this action wrote only `isMajor`, which left
      // `bafinReportRequired` false — and the detail page gates the whole BaFin
      // reporting panel on that flag. Major incidents therefore never showed the
      // reporting workflow at all.
      //
      // Once a report has actually been submitted the obligation is a matter of
      // record, so never flip the flag back off in that case, even if a re-save
      // drops the incident below the threshold.
      const bafinReportRequired =
        isMajor || existing.bafinReportRequired || existing.bafinInitialReportAt !== null;

      await db.iCTIncident.update({
        where: { id: parsedInput.incidentId },
        data: {
          bafinReportRequired,
          // First classification stamps the timestamp; later edits keep the
          // original, because the Art. 19 deadline runs from the first one.
          classifiedAt: existing.classifiedAt ?? new Date(),
          // Only nudge a still-untouched incident forward. Never walk back a
          // status the responder has already advanced (contained/resolved/…).
          ...(isMajor && existing.status === 'open'
            ? { status: 'investigating' as const }
            : {}),
          affectedClientsEstimate: parsedInput.affectedClientsEstimate ?? null,
          affectedTransactionsCount: parsedInput.affectedTransactionsCount ?? null,
          affectedMemberStatesCount: parsedInput.affectedMemberStatesCount ?? null,
          serviceDowntimeMinutes: parsedInput.serviceDowntimeMinutes ?? null,
          reputationalImpactLevel: parsedInput.reputationalImpactLevel ?? null,
          dataLossTypes: parsedInput.dataLossTypes,
          criticalServicesAffected: parsedInput.criticalServicesAffected,
          economicImpactDirectEur: parsedInput.economicImpactDirectEur ?? null,
          economicImpactIndirectEur: parsedInput.economicImpactIndirectEur ?? null,
          isMajor,
          majorClassificationReasons: reasons,
          // Derive boolean dataLossOccurred for backward-compat with the
          // pre-DORA `dataLossOccurred` field used in existing reports
          dataLossOccurred: parsedInput.dataLossTypes.length > 0,
        },
      });

      revalidatePath(`/[locale]/(app)/[orgId]/incidents/${parsedInput.incidentId}`, 'page');
      revalidatePath(`/[locale]/(app)/[orgId]/incidents`, 'page');

      return { success: true, isMajor, reasons };
    },
    {
      // The client sets `throwValidationErrors: true` globally, which turns any
      // Zod failure into an uncaught server exception — a 500 plus a Sentry
      // error instead of a field-level message. An out-of-range
      // affectedMemberStatesCount crashed the incident page that way
      // on 2026-07-13. Opt this action out so `validationErrors` reaches the
      // client and the sheet's onError toast handles it.
      throwValidationErrors: false,
    },
  );
