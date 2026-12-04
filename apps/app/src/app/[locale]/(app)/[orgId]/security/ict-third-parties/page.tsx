import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { Card, CardContent, PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { IctArrangementsClient } from './arrangements-client';

export default async function IctThirdPartiesPage({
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

  const [arrangements, vendors] = await Promise.all([
    db.ictThirdPartyArrangement.findMany({
      where: { organizationId: orgId },
      orderBy: [{ supportsCif: 'desc' }, { referenceNumber: 'asc' }],
      include: {
        vendor: { select: { id: true, name: true, category: true } },
      },
    }),
    db.vendor.findMany({
      where: { organizationId: orgId },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, category: true },
    }),
  ]);

  const t = await getTranslations('securityHub.ictThirdParties');

  return (
    <PageLayout>
      <PageHeader title={t('title')} description={t('description')} />
      {arrangements.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            <p>{t('emptyState.line1')}</p>
            <p className="mt-1">{t('emptyState.line2')}</p>
          </CardContent>
        </Card>
      ) : null}
      <IctArrangementsClient
        arrangements={arrangements.map((a) => ({
          ...a,
          contractStartDate: a.contractStartDate ? a.contractStartDate.toISOString() : null,
          contractEndDate: a.contractEndDate ? a.contractEndDate.toISOString() : null,
          exitStrategyLastTestedAt: a.exitStrategyLastTestedAt
            ? a.exitStrategyLastTestedAt.toISOString()
            : null,
          discontinuationDate: a.discontinuationDate
            ? a.discontinuationDate.toISOString()
            : null,
        }))}
        vendors={vendors}
      />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('securityHub.ictThirdParties');
  return { title: t('title') };
}
