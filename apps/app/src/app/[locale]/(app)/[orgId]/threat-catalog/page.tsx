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

import { ThreatCatalogClient } from './threat-catalog-client';

export default async function ThreatCatalogPage({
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

  const threats = await db.bsiThreatCatalog.findMany({
    orderBy: [{ category: 'asc' }, { code: 'asc' }],
  });

  const t = await getTranslations('securityHub.threatCatalog');

  const categoryCounts = threats.reduce<Record<string, number>>((acc, threat) => {
    acc[threat.category] = (acc[threat.category] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <PageLayout>
      <PageHeader title={t('title')} description={t('description')} />
      <Card>
        <CardHeader>
          <CardTitle>{t('summary.title')}</CardTitle>
          <CardDescription>{t('summary.description', { count: threats.length })}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {Object.entries(categoryCounts)
              .sort((a, b) => b[1] - a[1])
              .map(([category, count]) => (
                <Badge key={category} variant="outline">
                  {t(`categories.${category.replace('-', '_')}`)} · {count}
                </Badge>
              ))}
          </div>
        </CardContent>
      </Card>
      <ThreatCatalogClient threats={threats} />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('securityHub.threatCatalog');
  return { title: t('title') };
}
