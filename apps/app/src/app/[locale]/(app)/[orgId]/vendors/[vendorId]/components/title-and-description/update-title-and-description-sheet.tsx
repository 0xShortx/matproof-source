'use client';

import { useMediaQuery } from '@matproof/ui/hooks';
import type { Vendor } from '@db';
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
import { useCallback } from 'react';

import { UpdateTitleAndDescriptionForm } from './update-title-and-description-form';

interface UpdateTitleAndDescriptionSheetProps {
  vendor: Vendor;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UpdateTitleAndDescriptionSheet({
  vendor,
  open,
  onOpenChange,
}: UpdateTitleAndDescriptionSheetProps) {
  const t = useTranslations('vendors');
  const isDesktop = useMediaQuery('(min-width: 768px)');

  const handleSuccess = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  if (isDesktop) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t('updateVendor')}</SheetTitle>
            <SheetDescription>{t('updateVendorDescription')}</SheetDescription>
          </SheetHeader>
          <SheetBody>
            <UpdateTitleAndDescriptionForm vendor={vendor} onSuccess={handleSuccess} />
          </SheetBody>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{t('updateVendor')}</DrawerTitle>
        </DrawerHeader>
        <div className="p-4">
          <UpdateTitleAndDescriptionForm vendor={vendor} onSuccess={handleSuccess} />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
