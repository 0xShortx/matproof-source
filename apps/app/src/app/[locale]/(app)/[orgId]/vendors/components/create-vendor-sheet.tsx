'use client';

import { useMediaQuery } from '@matproof/ui/hooks';
import type { Member, User } from '@db';
import { useTranslations } from 'next-intl';
import {
  Button,
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  ScrollArea,
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@matproof/ui';
import { Add } from '@matproof/ui/icons';
import { useQueryState } from 'nuqs';
import { useCallback, useEffect, useState } from 'react';
import { CreateVendorForm } from './create-vendor-form';

export function CreateVendorSheet({
  assignees,
  organizationId,
}: {
  assignees: (Member & { user: User })[];
  organizationId: string;
}) {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const t = useTranslations('vendors');

  // The empty-state CTA on the vendors page opens this sheet by writing
  // ?createVendorSheet=true (see AppOnboarding's sheetName prop). Nothing read
  // that param, so the big "Add vendor" button on an empty vendor list changed
  // the URL and did nothing at all. Only the header trigger worked.
  const [queryOpen, setQueryOpen] = useQueryState('createVendorSheet');
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (queryOpen) setIsOpen(true);
  }, [queryOpen]);

  const handleOpenChange = useCallback(
    (open: boolean) => {
      setIsOpen(open);
      // Clear the param on close. Leaving it set means the effect above never
      // fires again, so the CTA would open the sheet exactly once per page load.
      if (!open && queryOpen) void setQueryOpen(null);
    },
    [queryOpen, setQueryOpen],
  );

  const handleSuccess = useCallback(() => {
    handleOpenChange(false);
  }, [handleOpenChange]);

  const trigger = (
    <Button onClick={() => setIsOpen(true)}>
      <Add size={16} className="mr-2" />
      {t('addVendor')}
    </Button>
  );

  if (isDesktop) {
    return (
      <>
        {trigger}
        <Sheet open={isOpen} onOpenChange={handleOpenChange}>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>{t('createVendor')}</SheetTitle>
            </SheetHeader>
            <SheetBody>
              <CreateVendorForm
                assignees={assignees}
                organizationId={organizationId}
                onSuccess={handleSuccess}
              />
            </SheetBody>
          </SheetContent>
        </Sheet>
      </>
    );
  }

  return (
    <>
      {trigger}
      <Drawer open={isOpen} onOpenChange={handleOpenChange}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{t('createVendor')}</DrawerTitle>
          </DrawerHeader>
          <div className="p-4">
            <CreateVendorForm
              assignees={assignees}
              organizationId={organizationId}
              onSuccess={handleSuccess}
            />
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}
