import { db } from '@db/server';
import { Badge } from '@matproof/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { getMessages, getTranslations } from 'next-intl/server';

import { DoraClassificationSheet } from './DoraClassificationSheet';

/**
 * DORA Art. 18 + RTS on incident classification — surfaces the
 * RTS-aligned major-incident calculation on the incident detail page.
 * Auditors look here first when reviewing whether the firm flagged
 * incidents correctly for BaFin notification.
 */
export async function DoraClassificationCard({
  orgId,
  incidentId,
}: {
  orgId: string;
  incidentId: string;
}) {
  const incident = await db.iCTIncident.findUnique({
    where: { id: incidentId },
    select: {
      id: true,
      organizationId: true,
      affectedClientsEstimate: true,
      affectedTransactionsCount: true,
      affectedMemberStatesCount: true,
      serviceDowntimeMinutes: true,
      reputationalImpactLevel: true,
      dataLossTypes: true,
      criticalServicesAffected: true,
      economicImpactDirectEur: true,
      economicImpactIndirectEur: true,
      isMajor: true,
      majorClassificationReasons: true,
    },
  });

  if (!incident || incident.organizationId !== orgId) return null;

  const t = await getTranslations('incidentManagement.dora');
  const messages = await getMessages();
  const reasonLabels = (((messages as Record<string, unknown>)?.incidentManagement as Record<string, unknown>)?.dora as Record<string, unknown>)?.reasonLabels as Record<string, string> | undefined;
  const humanizeReason = (raw: string): string => {
    if (reasonLabels?.[raw]) return reasonLabels[raw];
    // data_losses_X+Y prefix handling
    if (raw.startsWith('data_losses_')) {
      const losses = raw.slice('data_losses_'.length).split('+');
      const prefix = reasonLabels?._dataLossesPrefix ?? 'Data losses: ';
      return prefix + losses.join(', ');
    }
    return reasonLabels?._unknown ?? raw;
  };

  return (
    <Card className={incident.isMajor ? 'border-destructive/30 bg-destructive/10' : undefined}>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              {incident.isMajor ? (
                <ShieldAlert className="h-5 w-5 text-destructive" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-muted-foreground" />
              )}
              <CardTitle>{t('title')}</CardTitle>
              {incident.isMajor && (
                <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/30 font-semibold">
                  {t('majorBadge')}
                </Badge>
              )}
            </div>
            <CardDescription className="mt-1">
              {incident.isMajor ? t('descriptionMajor') : t('descriptionMinor')}
            </CardDescription>
          </div>
          <DoraClassificationSheet
            incidentId={incident.id}
            initial={{
              affectedClientsEstimate: incident.affectedClientsEstimate,
              affectedTransactionsCount: incident.affectedTransactionsCount,
              affectedMemberStatesCount: incident.affectedMemberStatesCount,
              serviceDowntimeMinutes: incident.serviceDowntimeMinutes,
              reputationalImpactLevel: incident.reputationalImpactLevel,
              dataLossTypes: incident.dataLossTypes,
              criticalServicesAffected: incident.criticalServicesAffected,
              economicImpactDirectEur:
                incident.economicImpactDirectEur != null
                  ? Number(incident.economicImpactDirectEur)
                  : null,
              economicImpactIndirectEur:
                incident.economicImpactIndirectEur != null
                  ? Number(incident.economicImpactIndirectEur)
                  : null,
            }}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Stat label={t('criteria.clients')} value={incident.affectedClientsEstimate} />
          <Stat label={t('criteria.transactions')} value={incident.affectedTransactionsCount} />
          <Stat label={t('criteria.memberStates')} value={incident.affectedMemberStatesCount} />
          <Stat
            label={t('criteria.downtime')}
            value={incident.serviceDowntimeMinutes}
            suffix={t('criteria.downtimeSuffix')}
          />
          <Stat
            label={t('criteria.economicDirect')}
            value={
              incident.economicImpactDirectEur != null
                ? `€${Number(incident.economicImpactDirectEur).toLocaleString('de-DE')}`
                : null
            }
          />
          <Stat
            label={t('criteria.economicIndirect')}
            value={
              incident.economicImpactIndirectEur != null
                ? `€${Number(incident.economicImpactIndirectEur).toLocaleString('de-DE')}`
                : null
            }
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <p className="text-xs uppercase text-muted-foreground">{t('criteria.reputational')}</p>
            <Badge variant="outline" className="mt-1">
              {t(`reputational.${incident.reputationalImpactLevel ?? 'none'}`)}
            </Badge>
          </div>
          <div>
            <p className="text-xs uppercase text-muted-foreground">{t('criteria.dataLosses')}</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {incident.dataLossTypes.length > 0 ? (
                incident.dataLossTypes.map((t) => (
                  <Badge key={t} variant="outline">
                    {t}
                  </Badge>
                ))
              ) : (
                <span className="text-sm text-muted-foreground">—</span>
              )}
            </div>
          </div>
        </div>

        <div>
          <p className="text-xs uppercase text-muted-foreground">{t('criteria.criticalServices')}</p>
          <Badge variant={incident.criticalServicesAffected ? 'default' : 'outline'} className="mt-1">
            {incident.criticalServicesAffected ? t('criteria.criticalYes') : t('criteria.criticalNo')}
          </Badge>
        </div>

        {incident.majorClassificationReasons.length > 0 && (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3">
            <p className="text-xs uppercase text-destructive">{t('reasonsHeading')}</p>
            <ul className="mt-1 list-disc pl-5 text-sm text-destructive">
              {incident.majorClassificationReasons.map((r) => (
                <li key={r}>{humanizeReason(r)}</li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Stat({
  label,
  value,
  suffix,
}: {
  label: string;
  value: string | number | null | undefined;
  suffix?: string;
}) {
  return (
    <div>
      <p className="text-xs uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">
        {value == null || value === '' ? '—' : `${value}${suffix ? ' ' + suffix : ''}`}
      </p>
    </div>
  );
}
