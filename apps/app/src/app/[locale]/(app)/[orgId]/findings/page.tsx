import { getUnifiedFindings } from '@/data/findings/getUnifiedFindings';
import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { FindingsClient } from './findings-client';

export default async function FindingsPage(props: {
  params: Promise<{ orgId: string; locale: string }>;
}) {
  const { orgId, locale } = await props.params;
  const t = await getTranslations('findings');

  const { findings, enabledSources } = await getUnifiedFindings(orgId);

  return (
    <PageLayout>
      <PageHeader title={t('title')} description={t('description')} />
      <FindingsClient
        findings={findings.map((f) => ({ ...f, createdAt: f.createdAt.toISOString() }))}
        enabledSources={enabledSources}
        orgId={orgId}
        locale={locale}
      />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('findings');
  return { title: t('title') };
}
