import { auth } from '@/utils/auth';
import { db } from '@db/server';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  PageLayout,
} from '@matproof/ui';
import { Asset, Building, DeliveryTruck, Document, Warning } from '@carbon/icons-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { ImportFormatCard } from './import-format-card';

export default async function ImportFormatsPage({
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

  const t = await getTranslations('settings.importFormats');

  return (
    <PageLayout>
      <PageHeader title={t('title')} description={t('description')} />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Document className="h-4 w-4 text-muted-foreground" />
            <CardTitle>{t('overview.title')}</CardTitle>
          </div>
          <CardDescription>{t('overview.description')}</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>{t('overview.behavior')}</p>
          <ul className="list-disc pl-5">
            <li>{t('overview.idempotent')}</li>
            <li>{t('overview.errors')}</li>
            <li>{t('overview.dates')}</li>
            <li>{t('overview.booleans')}</li>
          </ul>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <ImportFormatCard
          entityKey="assets"
          icon="asset"
          orgId={orgId}
          required={['code', 'name']}
          optional={[
            'description',
            'type',
            'informationDomain',
            'confidentialityRating',
            'integrityRating',
            'availabilityRating',
            '*Justification (per dimension)',
          ]}
          pageHref={`/${orgId}/assets`}
          templateKey="asset"
        />
        <ImportFormatCard
          entityKey="informationDomains"
          icon="building"
          orgId={orgId}
          required={['code', 'name']}
          optional={['description']}
          pageHref={`/${orgId}/information-domains`}
          templateKey="informationDomain"
        />
        <ImportFormatCard
          entityKey="risks"
          icon="warning"
          orgId={orgId}
          required={['title']}
          optional={[
            'description',
            'category',
            'department',
            'likelihood',
            'impact',
            'residualLikelihood',
            'residualImpact',
            'treatmentStrategy',
            'treatmentStrategyDescription',
            'bsiThreatCodes',
            'externalId',
          ]}
          pageHref={`/${orgId}/risk`}
          templateKey="risk"
        />
        <ImportFormatCard
          entityKey="ictThirdParties"
          icon="truck"
          orgId={orgId}
          required={['referenceNumber', 'vendorName']}
          optional={[
            'functionIdentifier',
            'ictServiceType',
            'functionDescription',
            'contractStartDate',
            'contractEndDate',
            'contractAutoRenewal',
            'contractNoticeDays',
            'contractCountry',
            'supportsCif',
            'substitutability',
            'substitutabilityReason',
            'hasExitStrategy',
            'exitStrategyLastTestedAt',
            'subcontractorSummary',
            'isDiscontinued',
            'discontinuationDate',
            'discontinuationReason',
            'notes',
          ]}
          pageHref={`/${orgId}/security/ict-third-parties`}
          templateKey="roi"
        />
      </div>
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings.importFormats');
  return { title: t('title') };
}
