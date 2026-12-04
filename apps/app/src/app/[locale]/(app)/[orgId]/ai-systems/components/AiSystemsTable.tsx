'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { formatDistanceToNow } from 'date-fns';

interface AiSystem {
  id: string;
  name: string;
  provider: string | null;
  providerType: string;
  riskCategory: string;
  status: string;
  conformityStatus: string;
  createdAt: string;
  updatedAt: string;
  _count?: {
    risks: number;
    incidents: number;
    conformityAssessments: number;
  };
}

interface AiSystemsTableProps {
  systems: AiSystem[];
  orgId: string;
}

export function AiSystemsTable({ systems, orgId }: AiSystemsTableProps) {
  const t = useTranslations('aiSystems');

  if (systems.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
        <div className="text-muted-foreground mb-2 text-lg font-medium">
          {t('emptyTitle')}
        </div>
        <p className="text-muted-foreground text-sm">
          {t('emptyDescription')}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border">
      <table className="w-full">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="px-4 py-3 text-left text-sm font-medium">{t('name')}</th>
            <th className="px-4 py-3 text-left text-sm font-medium">{t('provider')}</th>
            <th className="px-4 py-3 text-left text-sm font-medium">{t('riskCategory')}</th>
            <th className="px-4 py-3 text-left text-sm font-medium">{t('status')}</th>
            <th className="px-4 py-3 text-left text-sm font-medium">{t('conformity')}</th>
            <th className="px-4 py-3 text-left text-sm font-medium">{t('updated')}</th>
          </tr>
        </thead>
        <tbody>
          {systems.map((system) => (
            <tr key={system.id} className="border-b last:border-0 hover:bg-muted/25">
              <td className="px-4 py-3">
                <Link
                  href={`/${orgId}/ai-systems/${system.id}`}
                  className="font-medium text-primary hover:underline"
                >
                  {system.name}
                </Link>
              </td>
              <td className="px-4 py-3 text-sm text-muted-foreground">
                {system.provider || '-'}
              </td>
              <td className="px-4 py-3">
                <RiskCategoryBadge category={system.riskCategory} />
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={system.status} />
              </td>
              <td className="px-4 py-3">
                <ConformityBadge status={system.conformityStatus} />
              </td>
              <td className="px-4 py-3 text-sm text-muted-foreground">
                {formatDistanceToNow(new Date(system.updatedAt), { addSuffix: true })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RiskCategoryBadge({ category }: { category: string }) {
  const colors: Record<string, string> = {
    prohibited: 'bg-destructive/15 text-destructive font-semibold',
    high_risk: 'bg-destructive/10 text-destructive',
    limited_risk: 'bg-warning/10 text-warning-foreground',
    minimal_risk: 'bg-primary/10 text-primary',
    not_classified: 'bg-muted text-muted-foreground',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[category] || colors.not_classified}`}
    >
      {category.replace(/_/g, ' ')}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    draft: 'bg-muted text-muted-foreground',
    in_review: 'bg-warning/10 text-warning-foreground',
    active: 'bg-primary/10 text-primary',
    retired: 'bg-muted text-muted-foreground',
    suspended: 'bg-destructive/10 text-destructive',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[status] || colors.draft}`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}

function ConformityBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    not_started: 'bg-muted text-muted-foreground',
    in_progress: 'bg-warning/10 text-warning-foreground',
    compliant: 'bg-primary/10 text-primary',
    non_compliant: 'bg-destructive/10 text-destructive',
    exempt: 'bg-muted text-muted-foreground',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[status] || colors.not_started}`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}
