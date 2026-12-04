'use client';

import { downloadAssetTemplateAction } from '@/actions/imports/download-asset-template';
import { downloadInformationDomainTemplateAction } from '@/actions/imports/download-information-domain-template';
import { downloadRiskTemplateAction } from '@/actions/imports/download-risk-template';
import { downloadRoiTemplateAction } from '@/actions/imports/download-roi-template';
import { downloadBase64File } from '@/lib/imports/build-template';
import { Asset, Building, DeliveryTruck, Warning } from '@carbon/icons-react';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { ArrowRight, Download, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import Link from 'next/link';
import { toast } from 'sonner';

type TemplateKey = 'asset' | 'informationDomain' | 'risk' | 'roi';
type IconKey = 'asset' | 'building' | 'warning' | 'truck';

interface Props {
  entityKey: string;
  icon: IconKey;
  orgId: string;
  required: string[];
  optional: string[];
  pageHref: string;
  templateKey: TemplateKey;
}

const ICONS: Record<IconKey, React.ComponentType<{ className?: string }>> = {
  asset: Asset,
  building: Building,
  warning: Warning,
  truck: DeliveryTruck,
};

export function ImportFormatCard({
  entityKey,
  icon,
  required,
  optional,
  pageHref,
  templateKey,
}: Props) {
  const t = useTranslations('settings.importFormats');
  const tEntity = useTranslations(`settings.importFormats.entities.${entityKey}`);
  const IconCmp = ICONS[icon];

  // Pick the right action based on templateKey
  const assetAction = useAction(downloadAssetTemplateAction, {
    onSuccess: ({ data }) => data && downloadBase64File(data.fileName, data.fileData, data.mimeType),
    onError: () => toast.error(t('templateError')),
  });
  const domainAction = useAction(downloadInformationDomainTemplateAction, {
    onSuccess: ({ data }) => data && downloadBase64File(data.fileName, data.fileData, data.mimeType),
    onError: () => toast.error(t('templateError')),
  });
  const riskAction = useAction(downloadRiskTemplateAction, {
    onSuccess: ({ data }) => data && downloadBase64File(data.fileName, data.fileData, data.mimeType),
    onError: () => toast.error(t('templateError')),
  });
  const roiAction = useAction(downloadRoiTemplateAction, {
    onSuccess: ({ data }) => data && downloadBase64File(data.fileName, data.fileData, data.mimeType),
    onError: () => toast.error(t('templateError')),
  });

  const activeAction =
    templateKey === 'asset'
      ? assetAction
      : templateKey === 'informationDomain'
        ? domainAction
        : templateKey === 'risk'
          ? riskAction
          : roiAction;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <IconCmp className="h-5 w-5 text-muted-foreground" />
          <CardTitle>{tEntity('title')}</CardTitle>
        </div>
        <CardDescription>{tEntity('description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div>
          <p className="text-xs uppercase text-muted-foreground">{t('required')}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {required.map((f) => (
              <Badge key={f} variant="secondary" className="font-mono text-[10px]">
                {f}
              </Badge>
            ))}
          </div>
        </div>
        <div>
          <p className="text-xs uppercase text-muted-foreground">{t('optional')}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {optional.map((f) => (
              <Badge key={f} variant="outline" className="font-mono text-[10px]">
                {f}
              </Badge>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => activeAction.execute({})}
            disabled={activeAction.isExecuting}
          >
            {activeAction.isExecuting ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="mr-1.5 h-3.5 w-3.5" />
            )}
            {t('downloadTemplate')}
          </Button>
          <Link href={pageHref}>
            <Button variant="secondary" size="sm">
              {t('openModule')}
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
