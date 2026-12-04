import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { headers } from 'next/headers';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { VerifyFixPageClient } from './verify-fix-page-client';

export default async function VerifyFixPage({
  params,
}: {
  params: Promise<{
    locale: string;
    orgId: string;
    reportId: string;
    externalId: string;
  }>;
}) {
  const { locale, orgId, reportId, externalId } = await params;
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user.id) {
    redirect('/auth');
  }

  const member = await db.member.findFirst({
    where: {
      organizationId: orgId,
      userId: session.user.id,
      deactivated: false,
    },
  });

  if (!member) {
    redirect('/');
  }

  const org = await db.organization.findUnique({
    where: { id: orgId },
    select: { hasPentestAccess: true },
  });
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { isPlatformAdmin: true },
  });
  if (!org?.hasPentestAccess && !user?.isPlatformAdmin) {
    redirect(`/${locale}/upgrade/${orgId}/pentest`);
  }

  return (
    <VerifyFixPageClient
      orgId={orgId}
      reportId={reportId}
      externalId={decodeURIComponent(externalId)}
    />
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Verify Fix',
  };
}
