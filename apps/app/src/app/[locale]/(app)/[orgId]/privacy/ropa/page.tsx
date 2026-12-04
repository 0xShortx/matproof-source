import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { Card, CardContent, PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { RopaRecordsClient } from './records-client';
import { RopaSeedButton } from './seed-button';

export default async function RopaPage({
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

  const [records, org] = await Promise.all([
    db.ropaRecord.findMany({
      where: { organizationId: orgId },
      orderBy: { updatedAt: 'desc' },
    }),
    db.organization.findUnique({
      where: { id: orgId },
      select: { dpiaSuggestion: true },
    }),
  ]);

  const hasDpia = org?.dpiaSuggestion != null;

  const t = await getTranslations('privacy.ropa');

  return (
    <PageLayout>
      <PageHeader title={t('title')} description={t('description')} />
      {records.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            <p>{t('emptyState.line1')}</p>
            <p className="mt-1">{t('emptyState.line2')}</p>
            {hasDpia ? (
              <div className="mt-4 flex justify-center">
                <RopaSeedButton />
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
      <RopaRecordsClient
        records={records.map((r) => ({
          id: r.id,
          role: r.role,
          status: r.status,
          activityName: r.activityName,
          controllerName: r.controllerName,
          jointControllerName: r.jointControllerName,
          representativeName: r.representativeName,
          dpoContact: r.dpoContact,
          purpose: r.purpose,
          legalBasis: r.legalBasis,
          legalBasisNote: r.legalBasisNote,
          dataSubjectCategories: r.dataSubjectCategories,
          dataCategories: r.dataCategories,
          specialCategories: r.specialCategories,
          specialCategoryBasis: r.specialCategoryBasis,
          recipientCategories: r.recipientCategories,
          processingCategories: r.processingCategories,
          transfersOutsideEea: r.transfersOutsideEea,
          transferDestinations: r.transferDestinations,
          transferMechanism: r.transferMechanism,
          transferSafeguards: r.transferSafeguards,
          retentionPeriod: r.retentionPeriod,
          technicalMeasures: r.technicalMeasures,
          organizationalMeasures: r.organizationalMeasures,
          notes: r.notes,
          seededFromDpia: r.seededFromDpia,
          updatedAt: r.updatedAt.toISOString(),
        }))}
      />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('privacy.ropa');
  return { title: t('title') };
}
