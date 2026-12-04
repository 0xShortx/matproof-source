'use client';

import { Accordion } from '@matproof/ui/accordion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import type { Member, Policy } from '@db';
import { useLocale, useTranslations } from 'next-intl';
import useSWR from 'swr';
import type { FleetPolicy, Host } from '../types';
import { DeviceAgentAccordionItem } from './tasks/DeviceAgentAccordionItem';
import { PoliciesAccordionItem } from './tasks/PoliciesAccordionItem';

interface EmployeeTasksListProps {
  organizationId: string;
  policies: Policy[];
  member: Member;
  fleetPolicies: FleetPolicy[];
  host: Host | null;
}

export const EmployeeTasksList = ({
  organizationId,
  policies,
  member,
  fleetPolicies,
  host,
}: EmployeeTasksListProps) => {
  const t = useTranslations('tasks');
  const locale = useLocale();
  const { data: response, isValidating, mutate: fetchFleetPolicies } = useSWR<{ device: Host | null; fleetPolicies: FleetPolicy[] }>(
    `/api/fleet-policies?organizationId=${organizationId}`,
    async (url) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to fetch');
      return res.json();
    },
    {
      fallbackData: { device: host, fleetPolicies },
      refreshInterval: 0,
      revalidateOnFocus: false,
      revalidateOnMount: false
    },
  );

  if (!response) {
    return null;
  }

  // Check completion status
  const hasAcceptedPolicies =
    policies.length === 0 || policies.every((p) => p.signedBy.includes(member.id));
  const hasInstalledAgent = response.device !== null;
  const allFleetPoliciesPass =
    response.fleetPolicies.length === 0 || response.fleetPolicies.every((policy) => policy.response === 'pass');
  const hasCompletedDeviceSetup = hasInstalledAgent && allFleetPoliciesPass;

  // SKIPPED: Security awareness training removed for MVP
  const hasCompletedGeneralTraining = true; // Auto-complete in dev

  const completedCount = [
    hasAcceptedPolicies,
    hasCompletedDeviceSetup,
    hasCompletedGeneralTraining,
  ].filter(Boolean).length;

  const accordionItems = [
    {
      title: t('acceptPolicies'),
      content: <PoliciesAccordionItem policies={policies} member={member} />,
    },
    {
      title: t('downloadAgent'),
      content: (
        <DeviceAgentAccordionItem
          member={member}
          host={response.device}
          fleetPolicies={response.fleetPolicies}
          isLoading={isValidating}
          fetchFleetPolicies={fetchFleetPolicies}
        />
      ),
    },
    // REMOVED: Security awareness training - not needed for MVP
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>{t('overview')}</CardTitle>
          <CardDescription>
            {t('completeTasksMessage')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Progress indicator */}
          <div>
            <div className="text-muted-foreground text-sm">
              {t('tasksCompleted', { completed: completedCount, total: accordionItems.length })}
            </div>
            <div className="w-full bg-muted rounded-full h-2.5">
              <div
                className="bg-primary h-full rounded-full"
                style={{ width: `${(completedCount / accordionItems.length) * 100}%` }}
              ></div>
            </div>
          </div>

          <Accordion type="single" collapsible className="space-y-3">
            {accordionItems.map((item, idx) => (
              <div key={item.title ?? idx}>{item.content}</div>
            ))}
          </Accordion>

          {/* Go to Main App Dashboard button when all tasks complete */}
          {completedCount === accordionItems.length && (
            <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-green-800 font-medium mb-3">
                {t('allCompleted')}
              </p>
              <a
                href={`${
                  process.env.NEXT_PUBLIC_BETTER_AUTH_URL ?? ''
                }/${locale}`}
                className="inline-flex items-center justify-center px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
              >
                {t('goToDashboard')}
              </a>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
