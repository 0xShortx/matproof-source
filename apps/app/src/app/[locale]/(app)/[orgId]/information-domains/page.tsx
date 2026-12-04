import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { Card, CardContent, PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { InformationDomainsClient } from './information-domains-client';

export default async function InformationDomainsPage({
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

  const domains = await db.informationDomain.findMany({
    where: { organizationId: orgId },
    orderBy: { code: 'asc' },
    select: {
      id: true,
      code: true,
      name: true,
      description: true,
      _count: { select: { assets: true } },
      updatedAt: true,
    },
  });

  const t = await getTranslations('securityHub.informationDomains');

  return (
    <PageLayout>
      <PageHeader title={t('title')} description={t('description')} />
      {domains.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            <p>{t('emptyState.line1')}</p>
            <p className="mt-1">{t('emptyState.line2')}</p>
          </CardContent>
        </Card>
      ) : null}
      <InformationDomainsClient domains={domains} />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('securityHub.informationDomains');
  return { title: t('title') };
}
