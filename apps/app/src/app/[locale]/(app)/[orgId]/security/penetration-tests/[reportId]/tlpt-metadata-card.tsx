import { db } from '@db/server';
import { Badge } from '@matproof/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { Crosshair } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { TlptMetadataSheet } from './tlpt-metadata-sheet';

/**
 * Server-rendered card for the pentest report page that surfaces TLPT
 * (Threat-Led Penetration Testing) metadata per DORA Art. 26 +
 * TIBER-EU. Always shown — when the run isn't flagged as TLPT, the
 * card explains the distinction and offers a button to mark it.
 *
 * Returns null when the SecurityPenetrationTestRun row hasn't been
 * created yet (scan still provisioning).
 */
export async function TlptMetadataCard({
  orgId,
  reportId,
}: {
  orgId: string;
  reportId: string;
}) {
  const run = await db.securityPenetrationTestRun.findFirst({
    where: { providerRunId: reportId, organizationId: orgId },
    select: {
      providerRunId: true,
      isTlpt: true,
      tlptScenario: true,
      tlptTier: true,
      threatActorRef: true,
    },
  });

  if (!run) return null;

  const t = await getTranslations('securityHub.pentestTlpt');

  return (
    <Card className={run.isTlpt ? 'border-destructive/30 bg-destructive/10' : undefined}>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Crosshair className="h-4 w-4 text-muted-foreground" />
              <CardTitle>{t('title')}</CardTitle>
              {run.isTlpt && (
                <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/30 font-semibold">
                  TLPT · DORA Art. 26
                </Badge>
              )}
            </div>
            <CardDescription className="mt-1">
              {run.isTlpt ? t('descriptionActive') : t('descriptionInactive')}
            </CardDescription>
          </div>
          <TlptMetadataSheet
            providerRunId={run.providerRunId}
            initial={{
              isTlpt: run.isTlpt,
              tlptScenario: run.tlptScenario,
              tlptTier: run.tlptTier,
              threatActorRef: run.threatActorRef,
            }}
          />
        </div>
      </CardHeader>
      {run.isTlpt && (
        <CardContent className="space-y-2 text-sm">
          {run.tlptScenario && (
            <div>
              <p className="text-xs uppercase text-muted-foreground">{t('scenarioLabel')}</p>
              <p className="whitespace-pre-line">{run.tlptScenario}</p>
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {run.tlptTier && (
              <div>
                <p className="text-xs uppercase text-muted-foreground">{t('tierLabel')}</p>
                <Badge variant="outline">{run.tlptTier}</Badge>
              </div>
            )}
            {run.threatActorRef && (
              <div>
                <p className="text-xs uppercase text-muted-foreground">{t('threatActorLabel')}</p>
                <Badge variant="outline" className="font-mono">{run.threatActorRef}</Badge>
              </div>
            )}
          </div>
        </CardContent>
      )}
    </Card>
  );
}
