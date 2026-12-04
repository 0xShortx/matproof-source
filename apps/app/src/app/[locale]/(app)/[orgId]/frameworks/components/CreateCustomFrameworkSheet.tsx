'use client';

import { useCreateCustomFramework } from '@/hooks/use-create-custom-framework';
import { useRouter } from '@/i18n/navigation';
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
import { useState } from 'react';
import { toast } from 'sonner';

export function CreateCustomFrameworkSheet({ orgId }: { orgId: string }) {
  const t = useTranslations('frameworks.customFramework');
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const router = useRouter();
  const { create, isCreating } = useCreateCustomFramework();

  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [version, setVersion] = useState('1.0');

  const trigger = (
    <Button variant="outline" onClick={() => setIsOpen(true)}>
      <Add size={16} className="mr-2" />
      {t('createButton')}
    </Button>
  );

  async function handleSubmit() {
    if (!name.trim()) {
      toast.error(t('nameRequired'));
      return;
    }
    try {
      const created = await create({ name, description, version });
      toast.success(t('created'));
      setIsOpen(false);
      setName('');
      setDescription('');
      setVersion('1.0');
      router.push(`/${orgId}/frameworks/${created.id}`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t('createFailed'),
      );
    }
  }

  const body = (
    <Stack gap="md">
      <Stack gap="xs">
        <Label htmlFor="custom-framework-name">{t('name')}</Label>
        <Input
          id="custom-framework-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('namePlaceholder')}
          maxLength={120}
          disabled={isCreating}
        />
      </Stack>
      <Stack gap="xs">
        <Label htmlFor="custom-framework-description">{t('description')}</Label>
        <Textarea
          id="custom-framework-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t('descriptionPlaceholder')}
          maxLength={2000}
          rows={5}
          disabled={isCreating}
        />
      </Stack>
      <Stack gap="xs">
        <Label htmlFor="custom-framework-version">{t('version')}</Label>
        <Input
          id="custom-framework-version"
          value={version}
          onChange={(e) => setVersion(e.target.value)}
          placeholder="1.0"
          maxLength={40}
          disabled={isCreating}
        />
      </Stack>
      <div className="flex justify-end pt-2">
        <Button onClick={handleSubmit} disabled={isCreating || !name.trim()}>
          {isCreating ? t('creating') : t('createButton')}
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
