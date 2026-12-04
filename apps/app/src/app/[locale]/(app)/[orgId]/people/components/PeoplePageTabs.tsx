'use client';

import { PageHeader, PageLayout } from '@matproof/ui';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@matproof/ui';
import { useTranslations } from 'next-intl';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, type ReactNode } from 'react';

interface PeoplePageTabsProps {
  peopleContent: ReactNode;
  employeeTasksContent: ReactNode | null;
  devicesContent: ReactNode;
  findingsContent: ReactNode;
  showEmployeeTasks: boolean;
}

const VALID_TABS = ['people', 'employee-tasks', 'devices', 'findings'] as const;
type ValidTab = (typeof VALID_TABS)[number];

export function PeoplePageTabs({
  peopleContent,
  employeeTasksContent,
  devicesContent,
  findingsContent,
  showEmployeeTasks,
}: PeoplePageTabsProps) {
  const t = useTranslations('people');
  const router = useRouter();
  const searchParams = useSearchParams();

  const tabParam = searchParams.get('tab');
  const activeTab: ValidTab =
    tabParam && (VALID_TABS as readonly string[]).includes(tabParam)
      ? (tabParam as ValidTab)
      : 'people';

  const handleTabChange = useCallback(
    (value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value === 'people') {
        params.delete('tab');
      } else {
        params.set('tab', value);
      }
      const qs = params.toString();
      router.replace(qs ? `?${qs}` : '?', { scroll: false });
    },
    [router, searchParams],
  );

  return (
    <Tabs value={activeTab} onValueChange={handleTabChange}>
      <PageLayout
        header={
          <PageHeader
            title={t('people')}
            tabs={
              <TabsList>
                <TabsTrigger value="people">{t('people')}</TabsTrigger>
                {showEmployeeTasks && (
                  <TabsTrigger value="employee-tasks">{t('employeeTasks')}</TabsTrigger>
                )}
                <TabsTrigger value="devices">{t('employeeDevices')}</TabsTrigger>
                <TabsTrigger value="findings">{t('findings')}</TabsTrigger>
              </TabsList>
            }
          />
        }
      >
        <TabsContent value="people">{peopleContent}</TabsContent>
        {showEmployeeTasks && (
          <TabsContent value="employee-tasks">{employeeTasksContent}</TabsContent>
        )}
        <TabsContent value="devices">{devicesContent}</TabsContent>
        <TabsContent value="findings">{findingsContent}</TabsContent>
      </PageLayout>
    </Tabs>
  );
}
