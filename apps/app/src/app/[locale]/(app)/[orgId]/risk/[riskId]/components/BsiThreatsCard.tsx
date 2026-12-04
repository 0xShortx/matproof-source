import { db } from '@db/server';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { Badge } from '@matproof/ui/badge';
import { BookText } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { BsiThreatsManageSheet } from './BsiThreatsManageSheet';

/**
 * Server-rendered card for the risk detail page. Shows the BSI
 * Elementare Gefährdungen currently attached to the risk and a
 * Manage button that opens a multi-select sheet.
 *
 * Loads the full 47-entry catalog server-side so the sheet doesn't
 * need its own fetch. Returns null if the catalog hasn't been
 * seeded yet (graceful degradation pre-seed).
 */
export async function BsiThreatsCard({
  riskId,
  orgId: _orgId,
}: {
  riskId: string;
  orgId: string;
}) {
  const [risk, allThreats] = await Promise.all([
    db.risk.findUnique({
      where: { id: riskId },
      include: {
        bsiThreats: {
          select: { id: true, code: true, titleDe: true, category: true },
          orderBy: { code: 'asc' },
        },
      },
    }),
    db.bsiThreatCatalog.findMany({
      select: {
        id: true,
        code: true,
        titleDe: true,
        titleEn: true,
        category: true,
        cia: true,
      },
      orderBy: [{ category: 'asc' }, { code: 'asc' }],
    }),
  ]);

  if (!risk || allThreats.length === 0) return null;

  const t = await getTranslations('risks.bsiThreats');

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookText className="h-4 w-4 text-muted-foreground" />
            <CardTitle>{t('title')}</CardTitle>
          </div>
          <BsiThreatsManageSheet
            riskId={riskId}
            allThreats={allThreats}
            attached={risk.bsiThreats.map((tt) => tt.id)}
          />
        </div>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent>
        {risk.bsiThreats.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('emptyState')}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {risk.bsiThreats.map((tt) => (
              <Badge key={tt.id} variant="secondary">
                <span className="font-mono text-xs">{tt.code}</span>
                <span className="ml-1">{tt.titleDe}</span>
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
