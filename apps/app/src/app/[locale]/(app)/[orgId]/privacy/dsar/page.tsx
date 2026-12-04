import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { Card, CardContent, PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { DsarRequestsClient } from './requests-client';

export default async function DsarPage({
  params,
}: {
  params: Promise<{ locale: string; orgId: string }>;
}) {
  const { orgId } = await params;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user.id) redirect('/auth');
  const member = await db.member.findFirst({
    where: { organizationId: orgId, userId: session.user.id, deactivated: false },
  });
  if (!member) redirect('/');

  const requests = await db.dsarRequest.findMany({
    where: { organizationId: orgId },
    orderBy: { dueAt: 'asc' },
  });

  const t = await getTranslations('privacy.dsar');

  return (
    <PageLayout>
      <PageHeader title={t('title')} description={t('description')} />
      {requests.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            <p>{t('emptyState.line1')}</p>
            <p className="mt-1">{t('emptyState.line2')}</p>
          </CardContent>
        </Card>
      ) : null}
      <DsarRequestsClient
        requests={requests.map((r) => ({
          id: r.id,
          requestType: r.requestType,
          status: r.status,
          requesterName: r.requesterName,
          requesterEmail: r.requesterEmail,
          requesterDetails: r.requesterDetails,
          identityVerified: r.identityVerified,
          identityVerificationNote: r.identityVerificationNote,
          receivedAt: r.receivedAt.toISOString(),
          dueAt: r.dueAt.toISOString(),
          extended: r.extended,
          extendedUntil: r.extendedUntil ? r.extendedUntil.toISOString() : null,
          extensionReason: r.extensionReason,
          fulfilledAt: r.fulfilledAt ? r.fulfilledAt.toISOString() : null,
          responseSummary: r.responseSummary,
          refusalReason: r.refusalReason,
          notes: r.notes,
        }))}
      />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('privacy.dsar');
  return { title: t('title') };
}
