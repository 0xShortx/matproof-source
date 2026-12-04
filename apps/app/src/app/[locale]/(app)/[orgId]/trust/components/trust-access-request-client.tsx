'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@matproof/ui/tabs';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { GrantsTab } from './grants-tab';
import { RequestsTab } from './request-tab';

export function TrustAccessRequestsClient({ orgId }: { orgId: string }) {
  const [tab, setTab] = useState<'requests' | 'grants'>('requests');
  const t = useTranslations('trust');

  return (
    <div className="flex flex-col gap-4">
      <Tabs value={tab} onValueChange={(v) => setTab(v as 'requests' | 'grants')}>
        <TabsList>
          <TabsTrigger value="requests">{t('accessRequestsTab')}</TabsTrigger>
          <TabsTrigger value="grants">{t('grantedAccessTab')}</TabsTrigger>
        </TabsList>
        <TabsContent value="requests">
          <RequestsTab orgId={orgId} />
        </TabsContent>
        <TabsContent value="grants">
          <GrantsTab orgId={orgId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
