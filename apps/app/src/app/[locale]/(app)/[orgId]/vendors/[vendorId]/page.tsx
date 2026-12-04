import { auth } from '@/utils/auth';
import { extractDomain } from '@/utils/normalize-website';
import { db } from '@db/server';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { VendorDetailTabs } from './components/VendorDetailTabs';

interface PageProps {
  params: Promise<{ vendorId: string; locale: string; orgId: string }>;
  searchParams?: Promise<{
    taskItemId?: string;
  }>;
}

/**
 * Vendor detail page - server component
 * Fetches initial data server-side for fast first render
 * Passes data to VendorDetailTabs which handles both Overview and Risk Assessment tabs
 */
export default async function VendorPage({ params, searchParams }: PageProps) {
  const { vendorId, orgId } = await params;
  const { taskItemId } = (await searchParams) ?? {};

  // Fetch data in parallel for faster loading
  const [vendorData, assignees, vendorLinks] = await Promise.all([
    getVendor({ vendorId, organizationId: orgId }),
    getAssignees(orgId),
    getVendorLinks({ vendorId, organizationId: orgId }),
  ]);

  if (!vendorData || !vendorData.vendor) {
    redirect('/');
  }

  // Hide vendor-level content when viewing a task in focus mode
  const isViewingTask = Boolean(taskItemId);

  return (
    <VendorDetailTabs
      vendorId={vendorId}
      orgId={orgId}
      vendor={vendorData.vendor}
      assignees={assignees}
      isViewingTask={isViewingTask}
      linkedControls={vendorLinks.linkedControls}
      allControls={vendorLinks.allControls}
      incidents={vendorLinks.incidents}
    />
  );
}

/**
 * The vendor's controls and incidents, for the two tabs added by F-006/F-008.
 *
 * `allControls` is the picker's option list, so it is the organization's
 * controls, not the vendor's. Both control queries exclude soft-deleted and
 * sync-archived rows, matching what the controls list itself shows.
 */
const getVendorLinks = cache(
  async (params: { vendorId: string; organizationId: string }) => {
    const { vendorId, organizationId } = params;

    const [linkedControls, allControls, incidents] = await Promise.all([
      db.control.findMany({
        where: {
          organizationId,
          deletedAt: null,
          archivedAt: null,
          vendors: { some: { id: vendorId } },
        },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      db.control.findMany({
        where: { organizationId, deletedAt: null, archivedAt: null },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      db.iCTIncident.findMany({
        where: { organizationId, relatedVendorId: vendorId },
        select: {
          id: true,
          title: true,
          status: true,
          severity: true,
          isMajor: true,
          detectedAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      linkedControls,
      allControls,
      incidents: incidents.map((incident) => ({
        ...incident,
        detectedAt: incident.detectedAt?.toISOString() ?? null,
      })),
    };
  },
);

const getVendor = cache(async (params: { vendorId: string; organizationId: string }) => {
  const { vendorId, organizationId } = params;
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    return null;
  }

  const vendor = await db.vendor.findUnique({
    where: {
      id: vendorId,
      organizationId,
    },
    include: {
      assignee: {
        include: {
          user: true,
        },
      },
    },
  });

  // Fetch risk assessment from GlobalVendors if vendor has a website
  // Find ALL duplicates and prefer the one WITH risk assessment data (most recent)
  const domain = extractDomain(vendor?.website ?? null);
  let globalVendor = null;
  if (domain) {
    const duplicates = await db.globalVendors.findMany({
      where: {
        website: {
          contains: domain,
        },
      },
      select: {
        website: true,
        riskAssessmentData: true,
        riskAssessmentVersion: true,
        riskAssessmentUpdatedAt: true,
      },
      orderBy: [{ riskAssessmentUpdatedAt: 'desc' }, { createdAt: 'desc' }],
    });

    // Prefer record WITH risk assessment data (most recent)
    globalVendor = duplicates.find((gv) => gv.riskAssessmentData !== null) ?? duplicates[0] ?? null;
  }

  // Merge GlobalVendors risk assessment data into vendor object for backward compatibility
  const vendorWithRiskAssessment = vendor
    ? {
        ...vendor,
        riskAssessmentData: globalVendor?.riskAssessmentData ?? null,
        riskAssessmentVersion: globalVendor?.riskAssessmentVersion ?? null,
        riskAssessmentUpdatedAt: globalVendor?.riskAssessmentUpdatedAt ?? null,
      }
    : null;

  return {
    vendor: vendorWithRiskAssessment,
    globalVendor,
  };
});

const getAssignees = cache(async (organizationId: string) => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    return [];
  }

  const assignees = await db.member.findMany({
    where: {
      organizationId,
      role: {
        notIn: ['employee', 'contractor'],
      },
      deactivated: false,
    },
    include: {
      user: true,
    },
  });

  return assignees;
});

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Vendors',
  };
}
