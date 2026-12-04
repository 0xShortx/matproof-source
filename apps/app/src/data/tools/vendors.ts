import { auth } from '@/utils/auth';
import { VendorCategory, VendorCriticality, VendorStatus } from '@db';
import { db } from '@db/server';
import { headers } from 'next/headers';
import { z } from 'zod';

export function getVendorTools() {
  return {
    getVendors,
    getVendorById,
  };
}

const MAX_ROWS = 200;

export const getVendors = {
  description:
    'List the vendors (suppliers, third parties) of the organization with their assessment ' +
    'status and DORA criticality. Use this for questions about suppliers, outsourcing or ' +
    'third-party risk.',
  inputSchema: z.object({
    status: z.enum(Object.values(VendorStatus) as [VendorStatus, ...VendorStatus[]]).optional(),
    category: z
      .enum(Object.values(VendorCategory) as [VendorCategory, ...VendorCategory[]])
      .optional(),
    criticality: z
      .enum(Object.values(VendorCriticality) as [VendorCriticality, ...VendorCriticality[]])
      .optional(),
    search: z.string().optional().describe('Case-insensitive match on the vendor name'),
  }),
  execute: async ({
    status,
    category,
    criticality,
    search,
  }: {
    status?: VendorStatus;
    category?: VendorCategory;
    criticality?: VendorCriticality;
    search?: string;
  }) => {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.session.activeOrganizationId) {
      return { error: 'Unauthorized' };
    }

    const vendors = await db.vendor.findMany({
      where: {
        organizationId: session.session.activeOrganizationId,
        status,
        category,
        criticality,
        ...(search ? { name: { contains: search, mode: 'insensitive' as const } } : {}),
      },
      select: {
        id: true,
        name: true,
        category: true,
        status: true,
        criticality: true,
        residualProbability: true,
        residualImpact: true,
        providerCountry: true,
        contractEndDate: true,
      },
      orderBy: { name: 'asc' },
      take: MAX_ROWS,
    });

    if (vendors.length === 0) {
      return { vendors: [], message: 'No vendors found' };
    }

    return { vendors, truncated: vendors.length === MAX_ROWS };
  },
};

export const getVendorById = {
  description:
    'Get one vendor by id with its evidence items, its ICT incidents and its DORA third-party ' +
    'arrangements. Get the id from getVendors first.',
  inputSchema: z.object({ id: z.string() }),
  execute: async ({ id }: { id: string }) => {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.session.activeOrganizationId) {
      return { error: 'Unauthorized' };
    }

    const vendor = await db.vendor.findFirst({
      where: { id, organizationId: session.session.activeOrganizationId },
      select: {
        id: true,
        name: true,
        description: true,
        category: true,
        status: true,
        criticality: true,
        website: true,
        servicesProvided: true,
        providerCountry: true,
        dataProcessingCountry: true,
        leiCode: true,
        hasSubOutsourcing: true,
        hasAuditRights: true,
        exitStrategyStatus: true,
        contractStartDate: true,
        contractEndDate: true,
        tasks: {
          where: { deletedAt: null, archivedAt: null },
          select: { id: true, title: true, status: true },
        },
        ictIncidents: {
          select: { id: true, title: true, status: true, severity: true, detectedAt: true },
        },
        ictThirdPartyArrangements: { select: { id: true } },
      },
    });

    if (!vendor) {
      return { vendor: null, message: 'Vendor not found' };
    }

    return { vendor };
  },
};
