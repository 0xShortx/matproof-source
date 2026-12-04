import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { headers } from 'next/headers';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { NewPenetrationTestPageClient } from './new-penetration-test-page-client';

export default async function NewPenetrationTestPage({
  params,
}: {
  params: Promise<{ locale: string; orgId: string }>;
}) {
  const { locale, orgId } = await params;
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

  return <NewPenetrationTestPageClient orgId={orgId} />;
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'New Penetration Test',
  };
}
