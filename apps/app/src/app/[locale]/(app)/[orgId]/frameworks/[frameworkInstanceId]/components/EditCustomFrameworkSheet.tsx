'use client';

import { useUpdateCustomFramework } from '@/hooks/use-update-custom-framework';
import {
  Button,
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  Input,
  Label,
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Stack,
  Textarea,
} from '@matproof/ui';
import { useMediaQuery } from '@matproof/ui/hooks';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

interface EditCustomFrameworkSheetProps {
  frameworkInstanceId: string;
  current: { name: string; description: string; version: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditCustomFrameworkSheet({
  frameworkInstanceId,
  current,
  open,
  onOpenChange,
}: EditCustomFrameworkSheetProps) {
  const t = useTranslations('frameworks.editFramework');
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const router = useRouter();
  const { update, isUpdating } = useUpdateCustomFramework(frameworkInstanceId);

  const [name, setName] = useState(current.name);
  const [description, setDescription] = useState(current.description);
  const [version, setVersion] = useState(current.version);

  // Reset state when re-opening with potentially new current values
  useEffect(() => {
    if (open) {
      setName(current.name);
      setDescription(current.description);
      setVersion(current.version);
    }
  }, [open, current.name, current.description, current.version]);

  async function handleSubmit() {
    if (!name.trim()) {
      toast.error(t('nameRequired'));
      return;
    }
    try {
      await update({ name, description, version });
      toast.success(t('updated'));
      onOpenChange(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('updateFailed'));
    }
  }

  const body = (
    <Stack gap="md">
      <Stack gap="xs">
        <Label htmlFor="edit-framework-name">{t('name')}</Label>
        <Input
          id="edit-framework-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={120}
          disabled={isUpdating}
        />
      </Stack>
      <Stack gap="xs">
        <Label htmlFor="edit-framework-description">{t('description')}</Label>
        <Textarea
          id="edit-framework-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={2000}
          rows={5}
          disabled={isUpdating}
        />
      </Stack>
      <Stack gap="xs">
        <Label htmlFor="edit-framework-version">{t('version')}</Label>
        <Input
          id="edit-framework-version"
          value={version}
          onChange={(e) => setVersion(e.target.value)}
          maxLength={40}
          disabled={isUpdating}
        />
      </Stack>
      <div className="flex justify-end pt-2">
        <Button onClick={handleSubmit} disabled={isUpdating || !name.trim()}>
          {isUpdating ? t('saving') : t('save')}
        </Button>
      </div>
    </Stack>
  );

  if (isDesktop) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t('sheetTitle')}</SheetTitle>
          </SheetHeader>
          <SheetBody>{body}</SheetBody>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{t('sheetTitle')}</DrawerTitle>
        </DrawerHeader>
        <div className="px-4 pb-6">{body}</div>
      </DrawerContent>
    </Drawer>
  );
}
