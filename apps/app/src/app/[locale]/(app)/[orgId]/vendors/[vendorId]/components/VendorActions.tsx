'use client';

import { regenerateVendorMitigationAction } from '@/app/[locale]/(app)/[orgId]/vendors/[vendorId]/actions/regenerate-vendor-mitigation';
import { triggerVendorRiskAssessmentAction } from '@/app/[locale]/(app)/[orgId]/vendors/[vendorId]/actions/trigger-vendor-risk-assessment';
import { useVendor } from '@/hooks/use-vendors';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@matproof/ui';
import { Edit, OverflowMenuVertical, Renew } from '@matproof/ui/icons';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { useSWRConfig } from 'swr';

interface VendorActionsProps {
  vendorId: string;
  orgId: string;
  onOpenEditSheet: () => void;
  onAssessmentTriggered?: (runId: string, publicAccessToken: string) => void;
}

export function VendorActions({
  vendorId,
  orgId,
  onOpenEditSheet,
  onAssessmentTriggered,
}: VendorActionsProps) {
  const { mutate: globalMutate } = useSWRConfig();
  const t = useTranslations('vendors');
  const tc = useTranslations('common');
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isAssessmentConfirmOpen, setIsAssessmentConfirmOpen] = useState(false);

  // Get SWR mutate function to refresh vendor data after mutations
  // Pass orgId to ensure same cache key as VendorPageClient
  const { mutate: refreshVendor } = useVendor(vendorId, { organizationId: orgId });

  const regenerate = useAction(regenerateVendorMitigationAction, {
    onSuccess: () => {
      toast.success(t('regenerationTriggered'));
      // Trigger SWR revalidation for vendor detail, list views, and comments
      refreshVendor();
      globalMutate((key) => Array.isArray(key) && key[0] === 'vendors', undefined, {
        revalidate: true,
      });
      // Invalidate comments cache for this vendor
      globalMutate(
        (key) => typeof key === 'string' && key.includes(`/v1/comments`) && key.includes(vendorId),
        undefined,
        { revalidate: true },
      );
    },
    onError: () => toast.error(t('failedToRegenerateMitigation')),
  });

  const triggerAssessment = useAction(triggerVendorRiskAssessmentAction, {
    onSuccess: (result) => {
      toast.success(t('assessmentRegenerationTriggered'));
      refreshVendor();
      globalMutate((key) => Array.isArray(key) && key[0] === 'vendors', undefined, {
        revalidate: true,
      });
      // Notify parent with run info for real-time tracking
      if (result.data?.runId && result.data?.publicAccessToken) {
        onAssessmentTriggered?.(result.data.runId, result.data.publicAccessToken);
      }
    },
    onError: () => toast.error(t('failedToRegenerateAssessment')),
  });

  const handleConfirm = () => {
    setIsConfirmOpen(false);
    toast.info(t('regeneratingMitigation'));
    regenerate.execute({ vendorId });
  };

  const handleAssessmentConfirm = () => {
    setIsAssessmentConfirmOpen(false);
    toast.info(t('regeneratingAssessment'));
    triggerAssessment.execute({ vendorId });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            aria-label="More actions"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
          >
            <OverflowMenuVertical />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={onOpenEditSheet}>
            <Edit size={16} />
            {tc('edit')}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setIsConfirmOpen(true)}>
            <Renew size={16} />
            {t('mitigation')}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setIsAssessmentConfirmOpen(true)}>
            <Renew size={16} />
            {t('assessment')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('regenerateMitigation')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('regenerateMitigationDescription')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={regenerate.status === 'executing'}>
              {tc('cancel')}
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirm} disabled={regenerate.status === 'executing'}>
              {regenerate.status === 'executing' ? t('working') : tc('confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isAssessmentConfirmOpen} onOpenChange={setIsAssessmentConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('regenerateAssessment')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('regenerateAssessmentDescription')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={triggerAssessment.status === 'executing'}>
              {tc('cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleAssessmentConfirm}
              disabled={triggerAssessment.status === 'executing'}
            >
              {triggerAssessment.status === 'executing' ? t('working') : tc('confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
