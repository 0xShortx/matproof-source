'use client';

import { useAddCustomRequirement } from '@/hooks/use-add-custom-requirement';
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
import { Add } from '@matproof/ui/icons';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';

export function AddCustomRequirementSheet({
  frameworkInstanceId,
}: {
  frameworkInstanceId: string;
}) {
  const t = useTranslations('frameworks.customRequirement');
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const router = useRouter();
  const { add, isAdding } = useAddCustomRequirement(frameworkInstanceId);

  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [description, setDescription] = useState('');

  const trigger = (
    <Button variant="outline" size="sm" onClick={() => setIsOpen(true)}>
      <Add size={16} className="mr-2" />
      {t('addButton')}
    </Button>
  );

  async function handleSubmit() {
    if (!name.trim() || !identifier.trim()) {
      toast.error(t('fieldsRequired'));
      return;
    }
    try {
      await add({ name, identifier, description });
      toast.success(t('added'));
      setIsOpen(false);
      setName('');
      setIdentifier('');
      setDescription('');
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('addFailed'));
    }
  }

  const body = (
    <Stack gap="md">
      <Stack gap="xs">
        <Label htmlFor="custom-req-identifier">{t('identifier')}</Label>
        <Input
          id="custom-req-identifier"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder={t('identifierPlaceholder')}
          maxLength={80}
          disabled={isAdding}
        />
      </Stack>
      <Stack gap="xs">
        <Label htmlFor="custom-req-name">{t('name')}</Label>
        <Input
          id="custom-req-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('namePlaceholder')}
          maxLength={200}
          disabled={isAdding}
        />
      </Stack>
      <Stack gap="xs">
        <Label htmlFor="custom-req-description">{t('description')}</Label>
        <Textarea
          id="custom-req-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t('descriptionPlaceholder')}
          maxLength={4000}
          rows={5}
          disabled={isAdding}
        />
      </Stack>
      <div className="flex justify-end pt-2">
        <Button
          onClick={handleSubmit}
          disabled={isAdding || !name.trim() || !identifier.trim()}
        >
          {isAdding ? t('adding') : t('addButton')}
        </Button>
      </div>
    </Stack>
  );

  if (isDesktop) {
    return (
      <>
        {trigger}
        <Sheet open={isOpen} onOpenChange={setIsOpen}>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>{t('sheetTitle')}</SheetTitle>
            </SheetHeader>
            <SheetBody>{body}</SheetBody>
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
            <DrawerTitle>{t('sheetTitle')}</DrawerTitle>
          </DrawerHeader>
          <div className="px-4 pb-6">{body}</div>
        </DrawerContent>
      </Drawer>
    </>
  );
}
