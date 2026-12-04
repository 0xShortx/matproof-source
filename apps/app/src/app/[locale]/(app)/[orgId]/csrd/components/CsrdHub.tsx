'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

interface CsrdHubProps {
  orgId: string;
  progress: {
    overallCompletion?: number;
    byStandard?: Record<string, { total: number; completed: number }>;
  } | null;
}

const SECTIONS = [
  {
    key: 'disclosures',
    href: (orgId: string) => `/${orgId}/csrd/disclosures`,
    icon: 'clipboard',
  },
  {
    key: 'governance',
    href: (orgId: string) => `/${orgId}/csrd/governance`,
    icon: 'shield',
  },
  {
    key: 'ghg',
    href: (orgId: string) => `/${orgId}/csrd/ghg`,
    icon: 'cloud',
  },
  {
    key: 'scope3Own',
    href: (orgId: string) => `/${orgId}/csrd/scope3-own`,
    icon: 'layers',
  },
  {
    key: 'xbrl',
    href: (orgId: string) => `/${orgId}/csrd/xbrl`,
    icon: 'code',
  },
  {
    key: 'report',
    href: (orgId: string) => `/${orgId}/csrd/report`,
    icon: 'file',
  },
  {
    key: 'assurance',
    href: (orgId: string) => `/${orgId}/csrd/assurance`,
    icon: 'checkCircle',
  },
  {
    key: 'dma',
    href: (orgId: string) => `/${orgId}/vendors/csrd-dma`,
    icon: 'scale',
  },
  {
    key: 'supplyChain',
    href: (orgId: string) => `/${orgId}/vendors/csrd-report`,
    icon: 'link',
  },
] as const;

export function CsrdHub({ orgId, progress }: CsrdHubProps) {
  const t = useTranslations('csrdOwn');

  const overallPct = progress?.overallCompletion ?? 0;

  return (
    <div className="space-y-6">
      {/* Overall Progress */}
      <div className="rounded-lg border p-4">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-medium">{t('overallProgress')}</span>
          <span className="text-muted-foreground">{overallPct}%</span>
        </div>
        <div className="h-2 w-full rounded-full bg-muted">
          <div
            className="h-2 rounded-full bg-primary transition-all"
            style={{ width: `${overallPct}%` }}
          />
        </div>
      </div>

      {/* Section Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.map((section) => (
          <Link
            key={section.key}
            href={section.href(orgId)}
            className="group rounded-lg border p-5 transition-colors hover:bg-muted/50"
          >
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-medium">{t(`sections.${section.key}.title`)}</h3>
              <span className="text-muted-foreground transition-transform group-hover:translate-x-0.5">
                &rarr;
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              {t(`sections.${section.key}.description`)}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
