'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { formatDistanceToNow } from 'date-fns';

interface Incident {
  id: string;
  title: string;
  description: string;
  status: string;
  severity: string;
  category: string;
  detectedAt: string | null;
  createdAt: string;
  bafinReportRequired: boolean;
  reportedBy?: {
    user?: { name?: string; email?: string };
  };
  assignee?: {
    user?: { name?: string; email?: string };
  } | null;
  relatedVendor?: { id: string; name: string } | null;
}

const STATUS_COLORS: Record<string, string> = {
  open: 'bg-destructive/10 text-destructive border border-destructive/30',
  detected: 'bg-destructive/10 text-destructive border border-destructive/20',
  investigating: 'bg-warning/10 text-warning-foreground border border-warning/30',
  contained: 'bg-primary/10 text-primary border border-primary/30',
  resolved: 'bg-primary text-primary-foreground border border-primary',
  closed: 'bg-muted text-muted-foreground border border-border',
};

const SEVERITY_COLORS: Record<string, string> = {
  critical: 'bg-destructive/10 text-destructive border border-destructive/30',
  high: 'bg-destructive/10 text-destructive border border-destructive/20',
  medium: 'bg-warning/10 text-warning-foreground border border-warning/30',
  low: 'bg-primary/10 text-primary border border-primary/30',
};

export function IncidentsList({
  incidents,
  orgId,
}: {
  incidents: Incident[];
  orgId: string;
}) {
  const t = useTranslations('incidentManagement');

  if (incidents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
        <p className="text-lg font-medium">{t('noIncidentsReported')}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('useReportIncidentButton')}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {incidents.map((incident) => (
        <Link
          key={incident.id}
          href={`/${orgId}/incidents/${incident.id}`}
          className="block rounded-lg border p-4 transition-colors hover:bg-muted/50"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="truncate font-medium">{incident.title}</h3>
                {incident.bafinReportRequired && (
                  <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                    BaFin
                  </span>
                )}
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                {incident.description}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="capitalize">{incident.category.replace(/_/g, ' ')}</span>
                <span>·</span>
                <span>
                  {incident.detectedAt
                    ? t('detectedAgo', { time: formatDistanceToNow(new Date(incident.detectedAt), { addSuffix: true }) })
                    : t('createdAgo', { time: formatDistanceToNow(new Date(incident.createdAt), { addSuffix: true }) })}
                </span>
                {incident.assignee?.user && (
                  <>
                    <span>·</span>
                    <span>{incident.assignee.user.name || incident.assignee.user.email}</span>
                  </>
                )}
                {/* The link to the vendor has been on the incident, in the DB
                    and in the API response all along; the list never showed it,
                    so the one question a third-party incident register exists to
                    answer — which supplier does this concern — needed a click
                    into each incident. */}
                {incident.relatedVendor && (
                  <>
                    <span>·</span>
                    <span className="rounded-full bg-muted px-2 py-0.5 font-medium text-foreground">
                      {t('relatedVendor')}: {incident.relatedVendor.name}
                    </span>
                  </>
                )}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${SEVERITY_COLORS[incident.severity] || ''}`}
              >
                {incident.severity}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_COLORS[incident.status] || ''}`}
              >
                {incident.status}
              </span>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
