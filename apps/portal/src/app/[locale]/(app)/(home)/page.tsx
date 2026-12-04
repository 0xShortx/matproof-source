import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Overview } from './components/Overview';

export default async function HomePage() {
  const t = await getTranslations('common');
  return (
    <div className="space-y-6">
      <Suspense fallback={<div>{t('loadingOverview')}</div>}>
        <Overview />
      </Suspense>
    </div>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('portal');
  return {
    title: t('overview'),
  };
}
