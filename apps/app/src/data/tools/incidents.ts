import { auth } from '@/utils/auth';
import { ICTIncidentCategory, ICTIncidentSeverity, ICTIncidentStatus } from '@db';
import { db } from '@db/server';
import { headers } from 'next/headers';
import { z } from 'zod';

export function getIncidentTools() {
  return {
    getIncidents,
    getIncidentById,
  };
}

const MAX_ROWS = 100;

export const getIncidents = {
  description:
    'List the ICT incidents of the organization. Use this for questions about incidents, ' +
    'outages, breaches, DORA major-incident classification or BaFin and ENISA reporting.',
  inputSchema: z.object({
    status: z
      .enum(Object.values(ICTIncidentStatus) as [ICTIncidentStatus, ...ICTIncidentStatus[]])
      .optional(),
    severity: z
      .enum(Object.values(ICTIncidentSeverity) as [ICTIncidentSeverity, ...ICTIncidentSeverity[]])
      .optional(),
    category: z
      .enum(Object.values(ICTIncidentCategory) as [ICTIncidentCategory, ...ICTIncidentCategory[]])
      .optional(),
    isMajor: z.boolean().optional().describe('Only incidents classified major under DORA'),
  }),
  execute: async ({
    status,
    severity,
    category,
    isMajor,
  }: {
    status?: ICTIncidentStatus;
    severity?: ICTIncidentSeverity;
    category?: ICTIncidentCategory;
    isMajor?: boolean;
  }) => {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.session.activeOrganizationId) {
      return { error: 'Unauthorized' };
    }

    const incidents = await db.iCTIncident.findMany({
      where: {
        organizationId: session.session.activeOrganizationId,
        status,
        severity,
        category,
        isMajor,
      },
      select: {
        id: true,
        title: true,
        status: true,
        severity: true,
        category: true,
        isMajor: true,
        detectedAt: true,
        resolvedAt: true,
        bafinReportRequired: true,
        enisaReportRequired: true,
        relatedVendor: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: MAX_ROWS,
    });

    if (incidents.length === 0) {
      return { incidents: [], message: 'No incidents found' };
    }

    return { incidents, truncated: incidents.length === MAX_ROWS };
  },
};

export const getIncidentById = {
  description:
    'Get one ICT incident by id with its timeline, its impact figures, its regulatory ' +
    'reporting state and the vendor it relates to. Get the id from getIncidents first.',
  inputSchema: z.object({ id: z.string() }),
  execute: async ({ id }: { id: string }) => {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.session.activeOrganizationId) {
      return { error: 'Unauthorized' };
    }

    const incident = await db.iCTIncident.findFirst({
      where: { id, organizationId: session.session.activeOrganizationId },
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        severity: true,
        category: true,
        isMajor: true,
        majorClassificationReasons: true,
        affectedServices: true,
        affectedClientsEstimate: true,
        criticalServicesAffected: true,
        dataLossOccurred: true,
        dataLossTypes: true,
        serviceDowntimeMinutes: true,
        detectedAt: true,
        classifiedAt: true,
        containedAt: true,
        resolvedAt: true,
        closedAt: true,
        rootCause: true,
        containmentActions: true,
        lessonsLearned: true,
        bafinReportRequired: true,
        bafinReferenceNumber: true,
        bafinInitialReportAt: true,
        bafinFinalReportAt: true,
        enisaReportRequired: true,
        enisaEarlyWarningAt: true,
        enisaFinalReportAt: true,
        relatedVendor: { select: { id: true, name: true } },
      },
    });

    if (!incident) {
      return { incident: null, message: 'Incident not found' };
    }

    return { incident };
  },
};
