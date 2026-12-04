'use client';

import { PageHeader, PageLayout } from '@matproof/ui';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@matproof/ui';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { TrustPageTab } from '../lib/tabs';

interface TrustPageTabsProps {
  /** Tab to open first, from `?tab=` (for example deep links to portal-settings). */
  defaultTab?: TrustPageTab;
  accessRequestsContent: ReactNode;
  portalSettingsContent: ReactNode;
  badgesContent: ReactNode;
}

export function TrustPageTabs({
  defaultTab = 'access-requests',
  accessRequestsContent,
  portalSettingsContent,
  badgesContent,
}: TrustPageTabsProps) {
  const t = useTranslations('trust');
  return (
    <Tabs defaultValue={defaultTab}>
      <PageLayout
        header={
          <PageHeader
            title={t('trust')}
            tabs={
              <TabsList>
                <TabsTrigger value="access-requests">{t('accessRequests')}</TabsTrigger>
                <TabsTrigger value="portal-settings">{t('portalSettings')}</TabsTrigger>
                <TabsTrigger value="badges">{t('badges')}</TabsTrigger>
              </TabsList>
            }
          />
        }
      >
        <TabsContent value="access-requests">{accessRequestsContent}</TabsContent>
        <TabsContent value="portal-settings">{portalSettingsContent}</TabsContent>
        <TabsContent value="badges">{badgesContent}</TabsContent>
      </PageLayout>
    </Tabs>
  );
}
