import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { ComplianceEvidenceCard } from './compliance-evidence-card';
import { PenetrationTestPageClient } from './penetration-test-page-client';
import { ScenarioKillChainCard } from './scenario-killchain-card';
import { TlptMetadataCard } from './tlpt-metadata-card';

interface ReportPageProps {
  params: Promise<{
    locale: string;
    orgId: string;
    reportId: string;
  }>;
}

export default async function PenetrationTestPage({ params }: ReportPageProps) {
  const { locale, orgId, reportId } = await params;
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user.id) {
    redirect('/auth');
  }

  const member = await db.member.findFirst({
    where: {
      userId: session.user.id,
      organizationId: orgId,
      deactivated: false,
    },
  });

  if (!member) {
    redirect('/');
  }

  const org = await db.organization.findUnique({
    where: { id: orgId },
    select: { hasPentestAccess: true, onboardingCompleted: true },
  });
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { isPlatformAdmin: true },
  });
  if (!org?.hasPentestAccess && !user?.isPlatformAdmin) {
    redirect(`/${locale}/upgrade/${orgId}/pentest`);
  }

  return (
    <PageLayout>
      <PageHeader title="Penetration Test">Review details for this report generation.</PageHeader>
      <ScenarioKillChainCard orgId={orgId} reportId={reportId} />
      <TlptMetadataCard orgId={orgId} reportId={reportId} />
      <ComplianceEvidenceCard orgId={orgId} reportId={reportId} />
      <PenetrationTestPageClient
        orgId={orgId}
        reportId={reportId}
        complianceOnboardingCompleted={org?.onboardingCompleted ?? false}
      />
    </PageLayout>
  );
}

export async function generateMetadata({ params }: ReportPageProps): Promise<Metadata> {
  const { reportId } = await params;
  return {
    title: `Penetration Test ${reportId}`,
  };
}
