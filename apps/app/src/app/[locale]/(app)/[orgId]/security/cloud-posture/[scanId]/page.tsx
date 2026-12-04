import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { hasModule } from '@matproof/db';
import { headers } from 'next/headers';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { ScanDetailClient } from './scan-detail-client';

export default async function CloudPostureScanPage({
  params,
}: {
  params: Promise<{ locale: string; orgId: string; scanId: string }>;
}) {
  const { locale, orgId, scanId } = await params;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user.id) redirect('/auth');

  const member = await db.member.findFirst({
    where: { organizationId: orgId, userId: session.user.id, deactivated: false },
  });
  if (!member) redirect('/');

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { isPlatformAdmin: true },
  });
  const entitled = await hasModule(db, orgId, 'cloud-posture');
  if (!entitled && !user?.isPlatformAdmin) {
    redirect(`/${locale}/${orgId}`);
  }

  return <ScanDetailClient orgId={orgId} scanId={scanId} />;
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Cloud scan' };
}
