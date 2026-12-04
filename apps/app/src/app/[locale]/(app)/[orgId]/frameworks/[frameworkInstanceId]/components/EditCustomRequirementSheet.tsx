'use client';

import { useUpdateCustomRequirement } from '@/hooks/use-update-custom-requirement';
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

interface EditCustomRequirementSheetProps {
  frameworkInstanceId: string;
  requirementKey: string;
  current: { name: string; identifier: string; description: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditCustomRequirementSheet({
  frameworkInstanceId,
  requirementKey,
  current,
  open,
  onOpenChange,
}: EditCustomRequirementSheetProps) {
  const t = useTranslations('frameworks.editRequirement');
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const router = useRouter();
  const { update, isUpdating } = useUpdateCustomRequirement(
    frameworkInstanceId,
    requirementKey,
  );

  const [name, setName] = useState(current.name);
  const [identifier, setIdentifier] = useState(current.identifier);
  const [description, setDescription] = useState(current.description);

  useEffect(() => {
    if (open) {
      setName(current.name);
      setIdentifier(current.identifier);
      setDescription(current.description);
    }
  }, [open, current.name, current.identifier, current.description]);

  async function handleSubmit() {
    if (!name.trim() || !identifier.trim()) {
      toast.error(t('fieldsRequired'));
      return;
    }
    try {
      await update({ name, identifier, description });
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
        <Label htmlFor="edit-req-identifier">{t('identifier')}</Label>
        <Input
          id="edit-req-identifier"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          maxLength={80}
          disabled={isUpdating}
        />
      </Stack>
      <Stack gap="xs">
        <Label htmlFor="edit-req-name">{t('name')}</Label>
        <Input
          id="edit-req-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={200}
          disabled={isUpdating}
        />
      </Stack>
      <Stack gap="xs">
        <Label htmlFor="edit-req-description">{t('description')}</Label>
        <Textarea
          id="edit-req-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={4000}
          rows={5}
          disabled={isUpdating}
        />
      </Stack>
      <div className="flex justify-end pt-2">
        <Button
          onClick={handleSubmit}
          disabled={isUpdating || !name.trim() || !identifier.trim()}
        >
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
