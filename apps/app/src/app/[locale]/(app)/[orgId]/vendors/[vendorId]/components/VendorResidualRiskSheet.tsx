'use client';

import { ResidualRiskForm } from '@/app/[locale]/(app)/[orgId]/vendors/[vendorId]/forms/risks/ResidualRiskForm';
import { useMediaQuery } from '@matproof/ui/hooks';
import type { Vendor } from '@db';
import { useTranslations } from 'next-intl';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@matproof/ui';
import { useQueryState } from 'nuqs';

export function VendorResidualRiskSheet({
  vendorId,
  initialRisk,
}: {
  vendorId: string;
  initialRisk?: Vendor;
}) {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [isOpen, setOpen] = useQueryState('residual-risk-sheet');
  const t = useTranslations('vendors');
  const open = isOpen === 'true';

  const handleOpenChange = (value: boolean) => {
    setOpen(value ? 'true' : null);
  };

  if (isDesktop) {
    return (
      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t('updateResidualRisk')}</SheetTitle>
            <SheetDescription>{t('residualRiskDescription')}</SheetDescription>
          </SheetHeader>
          <SheetBody>
            <ResidualRiskForm
              vendorId={vendorId}
              initialProbability={initialRisk?.residualProbability}
              initialImpact={initialRisk?.residualImpact}
            />
          </SheetBody>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Drawer open={open} onOpenChange={handleOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{t('updateResidualRisk')}</DrawerTitle>
        </DrawerHeader>
        <div className="p-4">
          <ResidualRiskForm
            vendorId={vendorId}
            initialProbability={initialRisk?.residualProbability}
            initialImpact={initialRisk?.residualImpact}
          />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
