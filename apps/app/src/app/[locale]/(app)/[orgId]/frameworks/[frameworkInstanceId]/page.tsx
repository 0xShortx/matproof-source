import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { headers } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import PageWithBreadcrumb from '@/components/pages/PageWithBreadcrumb';
import { getSingleFrameworkInstanceWithControls } from '../data/getSingleFrameworkInstanceWithControls';
import { EvidenceCoverage } from './components/EvidenceCoverage';
import { FrameworkControls } from './components/FrameworkControls';
import { FrameworkOverview } from './components/FrameworkOverview';
import { FrameworkRequirements } from './components/FrameworkRequirements';
import { FrameworkVersioningSection } from './components/FrameworkVersioningSection';
import { GapAnalysis } from './components/GapAnalysis';

interface PageProps {
  params: Promise<{
    frameworkInstanceId: string;
  }>;
}

export default async function FrameworkPage({ params }: PageProps) {
  const { frameworkInstanceId } = await params;

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect('/');
  }

  const organizationId = session.session.activeOrganizationId;

  if (!organizationId) {
    redirect('/');
  }

  const frameworkInstanceWithControls = await getSingleFrameworkInstanceWithControls({
    organizationId,
    frameworkInstanceId,
  });

  if (!frameworkInstanceWithControls) {
    redirect('/');
  }

  // Fetch requirement definitions for this framework
  const requirementDefinitions = await db.frameworkEditorRequirement.findMany({
    where: {
      frameworkId: frameworkInstanceWithControls.frameworkId,
    },
    // Configured display order first (module grouping preserves this DB order:
    // groups appear by their lowest sortOrder, rows within a group by sortOrder).
    // Null sortOrder sorts last → frameworks without a configured order fall back
    // to alphabetical exactly as before (no backfill needed).
    orderBy: [{ sortOrder: { sort: 'asc', nulls: 'last' } }, { name: 'asc' }],
  });

  // For custom frameworks: pre-fetch the requirements the org could
  // link in from other frameworks (platform OR same-org customs). Cheap
  // because the only sources are platform frameworks (visible=true) +
  // this org's own frameworks. Skipped for platform frameworks since
  // they don't expose the Link UI.
  const isCustomFramework =
    frameworkInstanceWithControls.framework.organizationId !== null;
  const linkableRequirements = isCustomFramework
    ? await db.frameworkEditorRequirement.findMany({
        where: {
          frameworkId: { not: frameworkInstanceWithControls.frameworkId },
          framework: {
            OR: [
              { visible: true, organizationId: null },
              { organizationId },
            ],
          },
        },
        select: {
          id: true,
          name: true,
          identifier: true,
          framework: { select: { name: true } },
        },
        orderBy: [{ framework: { name: 'asc' } }, { identifier: 'asc' }],
      })
    : [];

  const frameworkName = frameworkInstanceWithControls.framework.name;

  // `Task.controls` holds Control ids. This compared them against the
  // FrameworkInstance id, which no control can ever carry, so the query always
  // returned an empty list. Every status on this page is derived from policies
  // AND tasks, so a control whose tasks were all open still counted as
  // completed once its policies were published — the reason the reported
  // progress did not match what the customer saw in the tasks list.
  const frameworkControlIds = frameworkInstanceWithControls.controls.map(
    (control) => control.id,
  );

  const tasks = frameworkControlIds.length
    ? await db.task.findMany({
        where: {
          organizationId,
          controls: { some: { id: { in: frameworkControlIds } } },
        },
        include: {
          controls: true,
        },
      })
    : [];

  // Aggregate device coverage per requirement so the requirements list can
  // show "X/Y devices passing" without per-row queries.
  const deviceCoverageRows = await db.deviceControlEvidence.groupBy({
    by: ['requirementId', 'passed'],
    where: {
      device: { organizationId },
      requirement: {
        frameworkId: frameworkInstanceWithControls.frameworkId,
      },
    },
    _count: { _all: true },
  });

  const deviceCoverageByRequirement: Record<
    string,
    { passing: number; failing: number }
  > = {};
  for (const row of deviceCoverageRows) {
    const slot = (deviceCoverageByRequirement[row.requirementId] ??= {
      passing: 0,
      failing: 0,
    });
    if (row.passed) slot.passing += row._count._all;
    else slot.failing += row._count._all;
  }

  // Fetch evidence coverage for this framework instance
  const requirementMaps = await db.requirementMap.findMany({
    where: {
      frameworkInstanceId,
      control: {
        organizationId,
        deletedAt: null,
      },
    },
    include: {
      requirement: {
        select: {
          id: true,
          name: true,
          identifier: true,
          module: true,
          severity: true,
        },
      },
      evidenceLinks: {
        include: {
          evidenceSubmission: {
            select: { id: true, status: true },
          },
        },
      },
    },
  });

  // Deduplicate by requirement ID
  const reqCoverageMap = new Map<string, {
    requirementId: string;
    identifier: string;
    name: string;
    module: string | null;
    severity: string | null;
    evidenceCount: number;
    approvedCount: number;
    pendingCount: number;
    rejectedCount: number;
  }>();

  for (const rm of requirementMaps) {
    const existing = reqCoverageMap.get(rm.requirementId);
    const approved = rm.evidenceLinks.filter((l) => l.evidenceSubmission.status === 'approved').length;
    const pending = rm.evidenceLinks.filter((l) => l.evidenceSubmission.status === 'pending').length;
    const rejected = rm.evidenceLinks.filter((l) => l.evidenceSubmission.status === 'rejected').length;

    if (existing) {
      existing.evidenceCount += rm.evidenceLinks.length;
      existing.approvedCount += approved;
      existing.pendingCount += pending;
      existing.rejectedCount += rejected;
    } else {
      reqCoverageMap.set(rm.requirementId, {
        requirementId: rm.requirementId,
        identifier: rm.requirement.identifier,
        name: rm.requirement.name,
        module: rm.requirement.module,
        severity: rm.requirement.severity,
        evidenceCount: rm.evidenceLinks.length,
        approvedCount: approved,
        pendingCount: pending,
        rejectedCount: rejected,
      });
    }
  }

  const coverageRequirements = Array.from(reqCoverageMap.values()).sort((a, b) => {
    const aScore = a.approvedCount > 0 ? 2 : a.pendingCount > 0 ? 1 : 0;
    const bScore = b.approvedCount > 0 ? 2 : b.pendingCount > 0 ? 1 : 0;
    if (aScore !== bScore) return aScore - bScore;
    return a.identifier.localeCompare(b.identifier);
  });

  const coverageTotal = coverageRequirements.length;
  const coverageCovered = coverageRequirements.filter((r) => r.approvedCount > 0).length;
  const coveragePending = coverageRequirements.filter((r) => r.approvedCount === 0 && r.pendingCount > 0).length;

  const evidenceCoverage = {
    total: coverageTotal,
    covered: coverageCovered,
    pending: coveragePending,
    uncovered: coverageTotal - coverageCovered - coveragePending,
    percentage: coverageTotal > 0 ? Math.round((coverageCovered / coverageTotal) * 100) : 0,
    requirements: coverageRequirements,
  };

  const t = await getTranslations('frameworks');

  return (
    <PageWithBreadcrumb
      breadcrumbs={[
        { label: t('title'), href: `/${organizationId}/frameworks` },
        { label: frameworkName, current: true },
      ]}
    >
      <div className="flex flex-col gap-6">
        {/(dora)/i.test(frameworkName) && (
          <Link
            href={`/${organizationId}/frameworks/${frameworkInstanceId}/resilience-programme`}
            className="flex items-center justify-between rounded-lg border border-primary/30 bg-primary/5 px-5 py-4 transition hover:bg-primary/10"
          >
            <div>
              <p className="text-sm font-semibold">
                Digital Operational Resilience Testing Programme
              </p>
              <p className="text-xs text-muted-foreground">
                Roll your penetration tests + TLPT into auditor-ready Art. 24–27
                evidence and track the 3-year TLPT cadence.
              </p>
            </div>
            <span className="text-sm text-primary">Open →</span>
          </Link>
        )}
        <FrameworkVersioningSection
          frameworkInstanceId={frameworkInstanceId}
          hasActiveAudit={false}
        />
        <FrameworkOverview
          frameworkInstanceWithControls={frameworkInstanceWithControls}
          tasks={tasks || []}
        />
        <FrameworkControls
          frameworkInstanceWithControls={frameworkInstanceWithControls}
          requirementDefinitions={requirementDefinitions}
          tasks={tasks || []}
        />
        <EvidenceCoverage
          coverage={evidenceCoverage}
          frameworkInstanceId={frameworkInstanceId}
          orgId={organizationId}
        />
        <GapAnalysis
          coverageRequirements={coverageRequirements}
          frameworkInstanceId={frameworkInstanceId}
          orgId={organizationId}
        />
        <FrameworkRequirements
          requirementDefinitions={requirementDefinitions}
          frameworkInstanceWithControls={frameworkInstanceWithControls}
          tasks={tasks || []}
          deviceCoverageByRequirement={deviceCoverageByRequirement}
          linkableRequirements={linkableRequirements}
        />
      </div>
    </PageWithBreadcrumb>
  );
}
