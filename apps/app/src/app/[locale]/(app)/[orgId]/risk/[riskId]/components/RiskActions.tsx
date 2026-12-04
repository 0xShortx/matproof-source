'use client';

import { regenerateRiskMitigationAction } from '@/app/[locale]/(app)/[orgId]/risk/[riskId]/actions/regenerate-risk-mitigation';
import { useRisk } from '@/hooks/use-risks';
import { Button } from '@matproof/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@matproof/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@matproof/ui/dropdown-menu';
import { Cog } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { useSWRConfig } from 'swr';

export function RiskActions({ riskId, orgId }: { riskId: string; orgId: string }) {
  const { mutate: globalMutate } = useSWRConfig();
  const t = useTranslations('risks');
  const tc = useTranslations('common');
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  
  // Get SWR mutate function to refresh risk data after mutations
  // Pass orgId to ensure same cache key as RiskPageClient
  const { mutate: refreshRisk } = useRisk(riskId, { organizationId: orgId });
  
  const regenerate = useAction(regenerateRiskMitigationAction, {
    onSuccess: () => {
      toast.success(t('regenerationTriggered'));
      // Trigger SWR revalidation for risk detail, list views, and comments
      refreshRisk();
      globalMutate(
        (key) => Array.isArray(key) && key[0] === 'risks',
        undefined,
        { revalidate: true },
      );
      // Invalidate comments cache for this risk
      globalMutate(
        (key) => typeof key === 'string' && key.includes(`/v1/comments`) && key.includes(riskId),
        undefined,
        { revalidate: true },
      );
    },
    onError: () => toast.error(t('failedToRegenerateMitigation')),
  });

  const handleConfirm = () => {
    setIsConfirmOpen(false);
    toast.info(t('regeneratingMitigation'));
    regenerate.execute({ riskId });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Risk actions">
            <Cog className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setIsConfirmOpen(true)}>
            {t('regenerateRiskMitigation')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={isConfirmOpen} onOpenChange={(open) => !open && setIsConfirmOpen(false)}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>{t('regenerateMitigation')}</DialogTitle>
            <DialogDescription>
              {t('regenerateMitigationDescription')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setIsConfirmOpen(false)}
              disabled={regenerate.status === 'executing'}
            >
              {tc('cancel')}
            </Button>
            <Button onClick={handleConfirm} disabled={regenerate.status === 'executing'}>
              {regenerate.status === 'executing' ? t('working') : tc('confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
