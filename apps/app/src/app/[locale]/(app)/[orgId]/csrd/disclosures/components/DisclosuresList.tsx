'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { formatDistanceToNow } from 'date-fns';

interface Disclosure {
  id: string;
  esrsStandard: string;
  disclosureRef: string;
  title: string;
  status: string;
  reportingYear: number;
  updatedAt: string;
}

const STATUS_COLORS: Record<string, string> = {
  not_started: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
  in_progress: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  draft: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  under_review: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  approved: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  published: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
};

export function DisclosuresList({
  disclosures,
  orgId,
}: {
  disclosures: Disclosure[];
  orgId: string;
}) {
  const t = useTranslations('csrdOwn');

  if (disclosures.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
        <p className="text-lg font-medium">{t('disclosures.emptyTitle')}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('disclosures.emptyDescription')}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border">
      <table className="w-full">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="px-4 py-3 text-left text-sm font-medium">
              {t('disclosures.standard')}
            </th>
            <th className="px-4 py-3 text-left text-sm font-medium">
              {t('disclosures.ref')}
            </th>
            <th className="px-4 py-3 text-left text-sm font-medium">
              {t('disclosures.titleLabel')}
            </th>
            <th className="px-4 py-3 text-left text-sm font-medium">
              {t('disclosures.status')}
            </th>
            <th className="px-4 py-3 text-left text-sm font-medium">
              {t('disclosures.updated')}
            </th>
          </tr>
        </thead>
        <tbody>
          {disclosures.map((d) => (
            <tr key={d.id} className="border-b last:border-0 hover:bg-muted/25">
              <td className="px-4 py-3 text-sm font-medium">{d.esrsStandard}</td>
              <td className="px-4 py-3 text-sm text-muted-foreground">{d.disclosureRef}</td>
              <td className="px-4 py-3">
                <Link
                  href={`/${orgId}/csrd/disclosures/${d.id}`}
                  className="font-medium text-primary hover:underline"
                >
                  {d.title}
                </Link>
              </td>
              <td className="px-4 py-3">
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[d.status] || STATUS_COLORS.not_started}`}
                >
                  {d.status.replace(/_/g, ' ')}
                </span>
              </td>
              <td className="px-4 py-3 text-sm text-muted-foreground">
                {formatDistanceToNow(new Date(d.updatedAt), { addSuffix: true })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
