import PageWithBreadcrumb from '@/components/pages/PageWithBreadcrumb';
import { auth } from '@/utils/auth';
import type { FrameworkEditorRequirement } from '@db';
import { db } from '@db/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSingleFrameworkInstanceWithControls } from '../../../data/getSingleFrameworkInstanceWithControls';
import { RequirementControls } from './components/RequirementControls';
import { RequirementDeviceCoverage } from './components/RequirementDeviceCoverage';
import { RequirementEvidence } from './components/RequirementEvidence';
import { RequirementInheritedEvidence } from './components/RequirementInheritedEvidence';
import { getInheritedEvidence } from '@/lib/compliance/inherited-evidence';
import { RequirementSanctionsEvidence } from './components/RequirementSanctionsEvidence';

interface PageProps {
  params: Promise<{
    frameworkInstanceId: string;
    requirementKey: string;
  }>;
}

export default async function RequirementPage({ params }: PageProps) {
  const { frameworkInstanceId, requirementKey } = await params;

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

  const allReqDefsForFramework = await db.frameworkEditorRequirement.findMany({
    where: {
      frameworkId: frameworkInstanceWithControls.frameworkId,
    },
  });

  const requirementsFromDb = allReqDefsForFramework.reduce<
    Record<string, FrameworkEditorRequirement>
  >((acc, def) => {
    acc[def.id] = def;
    return acc;
  }, {});

  const currentRequirementDetails = requirementsFromDb[requirementKey];

  if (!currentRequirementDetails) {
    redirect(`/${organizationId}/frameworks/${frameworkInstanceId}`);
  }

  const frameworkName = frameworkInstanceWithControls.framework.name;

  const siblingRequirements = allReqDefsForFramework.filter((def) => def.id !== requirementKey);

  const siblingRequirementsDropdown = siblingRequirements.map((def) => ({
    label: def.name,
    href: `/${organizationId}/frameworks/${frameworkInstanceId}/requirements/${def.id}`,
  }));

  const tasks =
    (await db.task.findMany({
      where: {
        organizationId,
      },
      include: {
        controls: true,
      },
    })) || [];

  const relatedControls = await db.requirementMap.findMany({
    where: {
      frameworkInstanceId,
      requirementId: requirementKey,
      // The archive filter in packages/db/src/client.ts does not reach into an
      // `include`, so a deleted or sync-archived control stayed visible here
      // while the Controls list had already dropped it.
      control: { deletedAt: null, archivedAt: null },
    },
    include: {
      control: {
        include: {
          policies: true,
        },
      },
    },
  });

  // For custom frameworks: pre-load every other org control NOT yet
  // linked to this requirement, so the picker opens instantly. Skipped
  // for platform frameworks since the Link UI is gated on
  // framework.organizationId !== null.
  const isCustomFramework =
    frameworkInstanceWithControls.framework.organizationId !== null;
  const linkedControlIds = new Set(relatedControls.map((rc) => rc.controlId));
  const linkableControls = isCustomFramework
    ? (
        await db.control.findMany({
          where: {
            organizationId,
            archivedAt: null,
            id: { notIn: Array.from(linkedControlIds) },
          },
          select: { id: true, name: true, description: true },
          orderBy: { name: 'asc' },
        })
      )
    : [];

  const deviceEvidence = await db.deviceControlEvidence.findMany({
    where: {
      requirementId: requirementKey,
      device: { organizationId },
    },
    include: {
      device: {
        select: {
          id: true,
          name: true,
          hostname: true,
          member: {
            select: {
              id: true,
              user: { select: { name: true, email: true } },
            },
          },
        },
      },
    },
    orderBy: [{ passed: 'asc' }, { lastCheckIn: 'desc' }],
  });

  // Cross-framework crosswalks for this requirement, in both directions.
  // Curated platform reference data — see crosswalks.service.ts.
  const [outgoingCrosswalks, incomingCrosswalks] = await Promise.all([
    db.requirementCrosswalk.findMany({
      where: { sourceRequirementId: requirementKey },
      include: {
        targetRequirement: {
          select: {
            id: true,
            name: true,
            identifier: true,
            framework: { select: { id: true, name: true } },
          },
        },
      },
    }),
    db.requirementCrosswalk.findMany({
      where: { targetRequirementId: requirementKey },
      include: {
        sourceRequirement: {
          select: {
            id: true,
            name: true,
            identifier: true,
            framework: { select: { id: true, name: true } },
          },
        },
      },
    }),
  ]);

  // Build a framework-id → framework-instance-id map so the panel can
  // deep-link to crosswalked requirements inside the user's own org. When
  // the org has not enabled the related framework, the link is omitted
  // and the requirement renders as plain text.
  const frameworkInstanceByFrameworkId: Record<string, string> =
    outgoingCrosswalks.length > 0 || incomingCrosswalks.length > 0
      ? (
          await db.frameworkInstance.findMany({
            where: { organizationId },
            select: { id: true, frameworkId: true },
          })
        ).reduce<Record<string, string>>((acc, fi) => {
          acc[fi.frameworkId] = fi.id;
          return acc;
        }, {})
      : {};

  // Evidence reaching this requirement through a curated crosswalk. Display
  // only: this deliberately does NOT feed the compliance score, which would
  // move every reported percentage off the back of mappings rather than work
  // the customer did.
  const inheritedEvidence = await getInheritedEvidence({
    db,
    organizationId,
    incomingCrosswalks,
    frameworkInstanceByFrameworkId,
  });

  // Fetch evidence links for all requirement maps of this requirement
  const requirementMapIds = relatedControls.map((rc) => rc.id);
  const evidenceLinks = requirementMapIds.length > 0
    ? await db.evidenceLink.findMany({
        where: {
          requirementMapId: { in: requirementMapIds },
          organizationId,
        },
        include: {
          evidenceSubmission: {
            select: {
              id: true,
              formType: true,
              status: true,
              submittedAt: true,
              submittedBy: {
                select: {
                  id: true,
                  user: { select: { name: true, email: true } },
                },
              },
            },
          },
          control: { select: { id: true, name: true } },
          linkedBy: {
            select: {
              id: true,
              user: { select: { name: true, email: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      })
    : [];

  const maxLabelLength = 40;

  return (
    <PageWithBreadcrumb
      breadcrumbs={[
        { label: 'Frameworks', href: `/${organizationId}/frameworks` },
        {
          label: frameworkName,
          href: `/${organizationId}/frameworks/${frameworkInstanceId}`,
        },
        {
          label:
            currentRequirementDetails.name.length > maxLabelLength
              ? `${currentRequirementDetails.name.slice(0, maxLabelLength)}...`
              : currentRequirementDetails.name,
          dropdown: siblingRequirementsDropdown,
          current: true,
        },
      ]}
    >
      <div className="flex flex-col gap-6">
        <RequirementControls
          requirement={currentRequirementDetails}
          tasks={tasks}
          relatedControls={relatedControls}
          frameworkInstanceId={frameworkInstanceId}
          requirementKey={requirementKey}
          isCustomFramework={isCustomFramework}
          linkableControls={linkableControls}
        />
        <RequirementInheritedEvidence
          orgId={organizationId}
          outgoing={outgoingCrosswalks}
          incoming={incomingCrosswalks}
          frameworkInstanceByFrameworkId={frameworkInstanceByFrameworkId}
          inheritedEvidence={inheritedEvidence}
        />
        <RequirementDeviceCoverage deviceEvidence={deviceEvidence} />
        <RequirementSanctionsEvidence
          requirementId={requirementKey}
          organizationId={organizationId}
        />
        <RequirementEvidence evidenceLinks={evidenceLinks} />
      </div>
    </PageWithBreadcrumb>
  );
}
