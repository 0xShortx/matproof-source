import { db } from '@db/server';
import { Badge } from '@matproof/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { LayoutGrid } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';

import { crosswalkAssetToBausteine, ratingsToTier } from '@/lib/bsi/asset-to-bausteine';

/**
 * BSI-Standard 200-2 §8.4 Modellierung — for each Asset, derive which
 * Bausteine apply + which Anforderungs-Tier is required based on
 * V/I/V ratings (Maximumprinzip).
 *
 * Auditors expect this on every Asset detail page — it's the BSI
 * modeling step that converts the Schutzbedarf into concrete control
 * obligations.
 */
export async function BausteineCrosswalkCard({
  orgId,
  assetId,
}: {
  orgId: string;
  assetId: string;
}) {
  const [asset, allBausteine] = await Promise.all([
    db.asset.findFirst({
      where: { id: assetId, organizationId: orgId },
      select: {
        id: true,
        type: true,
        confidentialityRating: true,
        integrityRating: true,
        availabilityRating: true,
      },
    }),
    db.bsiBaustein.findMany({
      select: {
        code: true,
        titleDe: true,
        titleEn: true,
        layer: true,
        anforderungenBasis: true,
        anforderungenStandard: true,
        anforderungenHoch: true,
      },
    }),
  ]);

  if (!asset) return null;

  const matches = crosswalkAssetToBausteine(asset, allBausteine);
  const tier = ratingsToTier(
    asset.confidentialityRating,
    asset.integrityRating,
    asset.availabilityRating,
  );

  const t = await getTranslations('securityHub.assets.crosswalk');

  if (matches.length === 0) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <LayoutGrid className="h-4 w-4 text-muted-foreground" />
            <CardTitle>{t('title')}</CardTitle>
          </div>
          <CardDescription>{t('emptyState')}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const totalAnforderungen = matches.reduce(
    (sum, m) => sum + m.requiredAnforderungenCount,
    0,
  );

  const TIER_BADGE: Record<string, string> = {
    basis: 'bg-primary/10 text-primary border-primary/30',
    basis_standard: 'bg-warning/10 text-warning-foreground border-warning/30',
    basis_standard_hoch: 'bg-destructive/10 text-destructive border-destructive/30',
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <LayoutGrid className="h-4 w-4 text-muted-foreground" />
              <CardTitle>{t('title')}</CardTitle>
            </div>
            <CardDescription className="mt-1">
              {t('description', {
                bausteine: matches.length,
                anforderungen: totalAnforderungen,
              })}
            </CardDescription>
          </div>
          <Badge variant="outline" className={TIER_BADGE[tier]}>
            {t(`tier.${tier}`)}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {matches.map((m) => (
            <Link
              key={m.bausteinCode}
              href={`/${orgId}/bsi-kompendium#${m.bausteinCode}`}
              className="block rounded-md border border-border p-3 transition-colors hover:bg-muted/30"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-medium">{m.bausteinCode}</span>
                    <span className="text-sm">{m.bausteinTitleDe}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{m.bausteinTitleEn}</p>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <Badge variant="outline" className="text-[10px]">
                    {m.layer}
                  </Badge>
                  <span className="text-[10px] text-muted-foreground">
                    {t('anforderungenLabel', { count: m.requiredAnforderungenCount })}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{t('methodology')}</p>
      </CardContent>
    </Card>
  );
}
