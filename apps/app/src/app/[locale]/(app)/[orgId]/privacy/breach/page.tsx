import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { Card, CardContent, PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { BreachIncidentsClient } from './incidents-client';

export default async function BreachPage({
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

  const incidents = await db.breachIncident.findMany({
    where: { organizationId: orgId },
    orderBy: { authorityDeadline: 'asc' },
  });

  const t = await getTranslations('privacy.breach');

  return (
    <PageLayout>
      <PageHeader title={t('title')} description={t('description')} />
      {incidents.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            <p>{t('emptyState.line1')}</p>
            <p className="mt-1">{t('emptyState.line2')}</p>
          </CardContent>
        </Card>
      ) : null}
      <BreachIncidentsClient
        incidents={incidents.map((i) => ({
          id: i.id,
          reference: i.reference,
          title: i.title,
          status: i.status,
          breachType: i.breachType,
          description: i.description,
          occurredAt: i.occurredAt ? i.occurredAt.toISOString() : null,
          discoveredAt: i.discoveredAt.toISOString(),
          authorityDeadline: i.authorityDeadline.toISOString(),
          dataSubjectCategories: i.dataSubjectCategories,
          approxDataSubjects: i.approxDataSubjects,
          dataCategories: i.dataCategories,
          approxRecords: i.approxRecords,
          likelyConsequences: i.likelyConsequences,
          measuresTaken: i.measuresTaken,
          dpoContact: i.dpoContact,
          riskLevel: i.riskLevel,
          riskAssessment: i.riskAssessment,
          authorityNotificationRequired: i.authorityNotificationRequired,
          authorityNotifiedAt: i.authorityNotifiedAt
            ? i.authorityNotifiedAt.toISOString()
            : null,
          supervisoryAuthority: i.supervisoryAuthority,
          authorityReference: i.authorityReference,
          authorityDelayReason: i.authorityDelayReason,
          dataSubjectsNotificationRequired: i.dataSubjectsNotificationRequired,
          dataSubjectsNotifiedAt: i.dataSubjectsNotifiedAt
            ? i.dataSubjectsNotifiedAt.toISOString()
            : null,
          dataSubjectsNotificationMethod: i.dataSubjectsNotificationMethod,
          dataSubjectsExemption: i.dataSubjectsExemption,
          notes: i.notes,
        }))}
      />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('privacy.breach');
  return { title: t('title') };
}
