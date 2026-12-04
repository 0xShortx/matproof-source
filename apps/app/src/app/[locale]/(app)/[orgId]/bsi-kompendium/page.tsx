import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { Badge } from '@matproof/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  PageLayout,
} from '@matproof/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { BausteinClient } from './bausteine-client';

export default async function BsiKompendiumPage({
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

  const bausteine = await db.bsiBaustein.findMany({
    orderBy: [{ layer: 'asc' }, { code: 'asc' }],
  });

  const t = await getTranslations('securityHub.bsiKompendium');

  const layerCounts = bausteine.reduce<Record<string, number>>((acc, b) => {
    acc[b.layer] = (acc[b.layer] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <PageLayout>
      <PageHeader title={t('title')} description={t('description')} />
      <Card>
        <CardHeader>
          <CardTitle>{t('summary.title')}</CardTitle>
          <CardDescription>{t('summary.description', { count: bausteine.length })}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {Object.entries(layerCounts)
              .sort(
                (a, b) =>
                  (['ISMS', 'ORP', 'CON', 'OPS', 'DER', 'APP', 'SYS', 'NET', 'INF'].indexOf(a[0]) ??
                    99) -
                  (['ISMS', 'ORP', 'CON', 'OPS', 'DER', 'APP', 'SYS', 'NET', 'INF'].indexOf(b[0]) ??
                    99),
              )
              .map(([layer, count]) => (
                <Badge key={layer} variant="outline">
                  {t(`layers.${layer}`)} · {count}
                </Badge>
              ))}
          </div>
        </CardContent>
      </Card>
      <BausteinClient bausteine={bausteine} />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('securityHub.bsiKompendium');
  return { title: t('title') };
}
