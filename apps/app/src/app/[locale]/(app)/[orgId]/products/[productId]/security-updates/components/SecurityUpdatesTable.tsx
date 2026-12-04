'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

interface SecurityUpdate {
  id: string;
  version: string;
  releaseDate: string;
  description: string | null;
  cveIds: string[];
  isEmergency: boolean;
  createdAt: string;
}

export function SecurityUpdatesTable({
  updates,
  productId,
  orgId,
}: {
  updates: SecurityUpdate[];
  productId: string;
  orgId: string;
}) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const router = useRouter();
  const t = useTranslations('products');

  const handleDelete = async (updateId: string) => {
    if (!confirm(t('confirmDeleteUpdate'))) return;

    setDeletingId(updateId);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333'}/v1/products/${productId}/security-updates/${updateId}`,
        {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          credentials: 'include',
        },
      );
      if (res.ok) {
        router.refresh();
      }
    } catch {
      // Silently fail
    } finally {
      setDeletingId(null);
    }
  };

  if (updates.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
        <p className="text-muted-foreground">{t('noSecurityUpdates')}</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border">
      <table className="w-full">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="px-4 py-3 text-left text-sm font-medium">
              {t('version')}
            </th>
            <th className="px-4 py-3 text-left text-sm font-medium">
              {t('releaseDate')}
            </th>
            <th className="px-4 py-3 text-left text-sm font-medium">
              {t('description')}
            </th>
            <th className="px-4 py-3 text-left text-sm font-medium">CVEs</th>
            <th className="px-4 py-3 text-left text-sm font-medium">
              {t('type')}
            </th>
            <th className="px-4 py-3 text-right text-sm font-medium">
              {t('actions')}
            </th>
          </tr>
        </thead>
        <tbody>
          {updates.map((upd) => (
            <tr
              key={upd.id}
              className="border-b last:border-0 hover:bg-muted/25"
            >
              <td className="px-4 py-3 text-sm font-mono font-medium">
                v{upd.version}
              </td>
              <td className="px-4 py-3 text-sm">
                {new Date(upd.releaseDate).toLocaleDateString()}
              </td>
              <td className="max-w-xs truncate px-4 py-3 text-sm text-muted-foreground">
                {upd.description || '-'}
              </td>
              <td className="px-4 py-3 text-sm">
                {upd.cveIds && upd.cveIds.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {upd.cveIds.map((cve) => (
                      <span
                        key={cve}
                        className="inline-flex rounded bg-muted px-1.5 py-0.5 text-xs font-mono"
                      >
                        {cve}
                      </span>
                    ))}
                  </div>
                ) : (
                  '-'
                )}
              </td>
              <td className="px-4 py-3">
                {upd.isEmergency ? (
                  <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-900/30 dark:text-red-400">
                    {t('emergency')}
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                    {t('regular')}
                  </span>
                )}
              </td>
              <td className="px-4 py-3 text-right">
                <button
                  onClick={() => handleDelete(upd.id)}
                  disabled={deletingId === upd.id}
                  className="text-sm text-red-600 hover:text-red-700 disabled:opacity-50 dark:text-red-400"
                >
                  {deletingId === upd.id ? '...' : t('delete')}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
