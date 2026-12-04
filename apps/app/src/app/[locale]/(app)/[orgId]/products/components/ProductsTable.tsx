'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { formatDistanceToNow } from 'date-fns';

interface Product {
  id: string;
  name: string;
  version: string | null;
  craClass: string;
  status: string;
  conformityStatus: string;
  updatedAt: string;
  _count?: { vulnerabilities: number; sboms: number };
}

export function ProductsTable({ products, orgId }: { products: Product[]; orgId: string }) {
  const t = useTranslations('products');

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
        <div className="text-muted-foreground mb-2 text-lg font-medium">{t('emptyTitle')}</div>
        <p className="text-muted-foreground text-sm">{t('emptyDescription')}</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border">
      <table className="w-full">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="px-4 py-3 text-left text-sm font-medium">{t('name')}</th>
            <th className="px-4 py-3 text-left text-sm font-medium">{t('version')}</th>
            <th className="px-4 py-3 text-left text-sm font-medium">{t('craClass')}</th>
            <th className="px-4 py-3 text-left text-sm font-medium">{t('status')}</th>
            <th className="px-4 py-3 text-left text-sm font-medium">{t('vulns')}</th>
            <th className="px-4 py-3 text-left text-sm font-medium">{t('updated')}</th>
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id} className="border-b last:border-0 hover:bg-muted/25">
              <td className="px-4 py-3">
                <Link href={`/${orgId}/products/${p.id}`} className="font-medium text-primary hover:underline">
                  {p.name}
                </Link>
              </td>
              <td className="px-4 py-3 text-sm text-muted-foreground">{p.version || '-'}</td>
              <td className="px-4 py-3"><CraClassBadge cls={p.craClass} /></td>
              <td className="px-4 py-3"><Badge value={p.status} type="status" /></td>
              <td className="px-4 py-3 text-sm">
                <span className={p._count?.vulnerabilities ? 'font-medium text-red-600' : 'text-muted-foreground'}>
                  {p._count?.vulnerabilities || 0}
                </span>
              </td>
              <td className="px-4 py-3 text-sm text-muted-foreground">
                {formatDistanceToNow(new Date(p.updatedAt), { addSuffix: true })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CraClassBadge({ cls }: { cls: string }) {
  const colors: Record<string, string> = {
    critical: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
    class_ii: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
    class_i: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
    default_class: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[cls] || colors.default_class}`}>
      {cls.replace(/_/g, ' ')}
    </span>
  );
}

function Badge({ value, type }: { value: string; type: string }) {
  const colors: Record<string, string> = {
    draft: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
    in_development: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
    released: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
    end_of_life: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
    withdrawn: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[value] || colors.draft}`}>
      {value.replace(/_/g, ' ')}
    </span>
  );
}
