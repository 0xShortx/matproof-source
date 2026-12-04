import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { Card, CardContent, PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { AssetsClient } from './assets-client';

export default async function AssetsPage({
  params,
}: {
  params: Promise<{ locale: string; orgId: string }>;
}) {
  const { orgId } = await params;
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session?.user.id) {
    redirect('/auth');
  }

  const member = await db.member.findFirst({
    where: { organizationId: orgId, userId: session.user.id, deactivated: false },
  });

  if (!member) {
    redirect('/');
  }

  const assets = await db.asset.findMany({
    where: { organizationId: orgId },
    orderBy: [{ type: 'asc' }, { code: 'asc' }],
    select: {
      id: true,
      code: true,
      name: true,
      description: true,
      type: true,
      parentId: true,
      informationDomainId: true,
      confidentialityRating: true,
      integrityRating: true,
      availabilityRating: true,
      confidentialityJustification: true,
      integrityJustification: true,
      availabilityJustification: true,
      confidentialityDerivation: true,
      integrityDerivation: true,
      availabilityDerivation: true,
      isCriticalOrImportantFunction: true,
      recoveryTimeObjectiveMinutes: true,
      recoveryPointObjectiveMinutes: true,
      cifJustification: true,
      informationDomain: { select: { code: true, name: true } },
      updatedAt: true,
    },
  });

  const informationDomains = await db.informationDomain.findMany({
    where: { organizationId: orgId },
    orderBy: { code: 'asc' },
    select: { id: true, code: true, name: true },
  });

  const t = await getTranslations('securityHub.assets');

  return (
    <PageLayout>
      <PageHeader title={t('title')} description={t('description')} />
      {assets.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            <p>{t('emptyState.line1')}</p>
            <p className="mt-1">{t('emptyState.line2')}</p>
          </CardContent>
        </Card>
      ) : null}
      <AssetsClient assets={assets} informationDomains={informationDomains} />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('securityHub.assets');
  return { title: t('title') };
}
