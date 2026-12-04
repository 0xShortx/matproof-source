'use client';

import { useMediaQuery } from '@matproof/ui/hooks';
import type { Member, User } from '@db';
import {
  Button,
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@matproof/ui';
import { Add } from '@matproof/ui/icons';
import { useCallback, useState } from 'react';
import { CreateRisk } from '../forms/risks/create-risk-form';

export function CreateRiskSheet({ assignees }: { assignees: (Member & { user: User })[] }) {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [isOpen, setIsOpen] = useState(false);

  const handleSuccess = useCallback(() => {
    setIsOpen(false);
  }, []);

  const trigger = (
    <Button onClick={() => setIsOpen(true)}>
      <Add size={16} className="mr-2" />
      Create Risk
    </Button>
  );

  if (isDesktop) {
    return (
      <>
        {trigger}
        <Sheet open={isOpen} onOpenChange={setIsOpen}>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Create New Risk</SheetTitle>
            </SheetHeader>
            <SheetBody>
              <CreateRisk assignees={assignees} onSuccess={handleSuccess} />
            </SheetBody>
          </SheetContent>
        </Sheet>
      </>
    );
  }

  return (
    <>
      {trigger}
      <Drawer open={isOpen} onOpenChange={setIsOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Create New Risk</DrawerTitle>
          </DrawerHeader>
          <div className="p-4">
            <CreateRisk assignees={assignees} onSuccess={handleSuccess} />
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}
