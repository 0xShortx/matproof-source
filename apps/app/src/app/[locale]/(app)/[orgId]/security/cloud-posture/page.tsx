import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { hasModule } from '@matproof/db';
import { PageHeader, PageLayout } from '@matproof/ui';
import { headers } from 'next/headers';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AddOnUpsell } from '@/components/add-on-upsell';
import { CloudPosturePageClient } from './cloud-posture-page-client';

export default async function CloudPosturePage({
  params,
}: {
  params: Promise<{ locale: string; orgId: string }>;
}) {
  const { locale, orgId } = await params;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user.id) redirect('/auth');

  const member = await db.member.findFirst({
    where: { organizationId: orgId, userId: session.user.id, deactivated: false },
  });
  if (!member) redirect('/');

  // Table-only module entitlement (see @matproof/db entitlements). Platform
  // admins bypass so support can investigate.
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { isPlatformAdmin: true },
  });
  const entitled = await hasModule(db, orgId, 'cloud-posture');
  if (!entitled && !user?.isPlatformAdmin) {
    // Premium add-on: show an in-page upsell instead of a jarring redirect.
    return (
      <PageLayout>
        <PageHeader
          title="Cloud Security Posture"
          description="Continuous CSPM across your AWS, Azure & GCP accounts — misconfigurations mapped to your frameworks."
        />
        <AddOnUpsell
          title="Cloud Security Posture"
          description="Scan your cloud accounts (AWS, Azure, GCP) for misconfigurations with Prowler and turn findings into framework evidence. A premium add-on on top of your plan."
        />
      </PageLayout>
    );
  }

  return <CloudPosturePageClient orgId={orgId} />;
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Cloud Security Posture' };
}
