'use client';

import { Link } from '@/i18n/navigation';
import { Stack, Text } from '@matproof/ui';
import { useFormatter, useTranslations } from 'next-intl';

export interface VendorIncidentRow {
  id: string;
  title: string;
  status: string;
  severity: string;
  isMajor: boolean;
  detectedAt: string | null;
}

interface VendorIncidentsTabProps {
  orgId: string;
  incidents: VendorIncidentRow[];
}

/**
 * ICT incidents recorded against this vendor.
 *
 * The beta user typed the vendor name into the incident title because nothing
 * linked the two (incident `inc_6a7f12550dd9e3cd85a5ebbf`, titled "Tally.so",
 * `relatedVendorId` NULL). With the picker in the create sheet, this is where
 * the link becomes visible from the vendor's side. See F-006.
 */
export function VendorIncidentsTab({ orgId, incidents }: VendorIncidentsTabProps) {
  const t = useTranslations('vendors');
  const format = useFormatter();

  if (incidents.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card p-8 text-center">
        <Text variant="muted" size="sm">
          {t('noLinkedIncidents')}
        </Text>
      </div>
    );
  }

  return (
    <Stack gap="md">
      <div className="rounded-lg border border-border bg-card divide-y divide-border">
        {incidents.map((incident) => (
          <Link
            key={incident.id}
            href={`/${orgId}/incidents/${incident.id}`}
            className="flex items-center justify-between gap-4 px-4 py-3 text-sm hover:bg-muted"
          >
            <span className="min-w-0 flex-1 truncate">{incident.title}</span>
            <span className="text-muted-foreground shrink-0 capitalize">{incident.severity}</span>
            <span className="text-muted-foreground shrink-0 capitalize">{incident.status}</span>
            <span className="text-muted-foreground shrink-0 tabular-nums">
              {incident.detectedAt
                ? format.dateTime(new Date(incident.detectedAt), { dateStyle: 'medium' })
                : '—'}
            </span>
          </Link>
        ))}
      </div>
    </Stack>
  );
}
