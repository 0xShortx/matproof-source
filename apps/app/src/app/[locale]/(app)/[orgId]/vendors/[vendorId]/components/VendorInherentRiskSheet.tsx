'use client';

import { InherentRiskForm } from '@/app/[locale]/(app)/[orgId]/vendors/[vendorId]/forms/risks/InherentRiskForm';
import { useMediaQuery } from '@matproof/ui/hooks';
import { Impact, Likelihood } from '@db';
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
import { useTranslations } from 'next-intl';
import { useQueryState } from 'nuqs';

export function VendorInherentRiskSheet({
  vendorId,
  initialProbability,
  initialImpact,
}: {
  vendorId: string;
  initialProbability?: Likelihood;
  initialImpact?: Impact;
}) {
  const t = useTranslations('vendors');
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [isOpen, setOpen] = useQueryState('inherent-risk-sheet');

  const handleOpenChange = (value: boolean) => {
    setOpen(value ? 'true' : null);
  };

  if (isDesktop) {
    return (
      <Sheet open={isOpen === 'true'} onOpenChange={handleOpenChange}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t('updateInherentRisk')}</SheetTitle>
            <SheetDescription>{t('selectInherentRiskLevel')}</SheetDescription>
          </SheetHeader>
          <SheetBody>
            <InherentRiskForm
              vendorId={vendorId}
              initialProbability={initialProbability}
              initialImpact={initialImpact}
            />
          </SheetBody>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Drawer open={isOpen === 'true'} onOpenChange={handleOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{t('updateInherentRisk')}</DrawerTitle>
        </DrawerHeader>
        <div className="p-4">
          <InherentRiskForm
            vendorId={vendorId}
            initialProbability={initialProbability}
            initialImpact={initialImpact}
          />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
