'use client';

import { useLinkRequirements } from '@/hooks/use-link-requirements';
import {
  Button,
  Checkbox,
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Stack,
} from '@matproof/ui';
import { useMediaQuery } from '@matproof/ui/hooks';
import { Link as LinkIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

export interface LinkableRequirement {
  id: string;
  name: string;
  identifier: string;
  framework: { name: string };
}

export function LinkRequirementSheet({
  frameworkInstanceId,
  linkableRequirements,
}: {
  frameworkInstanceId: string;
  linkableRequirements: LinkableRequirement[];
}) {
  const t = useTranslations('frameworks.linkRequirement');
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const router = useRouter();
  const { link, isLinking } = useLinkRequirements(frameworkInstanceId);

  const [isOpen, setIsOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setSelected(new Set());
      setSearch('');
    }
  }, [isOpen]);

  const filtered = useMemo(() => {
    if (!search.trim()) return linkableRequirements;
    const q = search.toLowerCase();
    return linkableRequirements.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.identifier.toLowerCase().includes(q) ||
        r.framework.name.toLowerCase().includes(q),
    );
  }, [linkableRequirements, search]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSubmit() {
    if (selected.size === 0) return;
    try {
      await link(Array.from(selected));
      toast.success(t('linked', { count: selected.size }));
      setIsOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('linkFailed'));
    }
  }

  const trigger = (
    <Button variant="outline" size="sm" onClick={() => setIsOpen(true)}>
      <LinkIcon size={16} className="mr-2" />
      {t('linkButton')}
    </Button>
  );

  const body =
    linkableRequirements.length === 0 ? (
      <p className="text-sm text-muted-foreground">{t('empty')}</p>
    ) : (
      <Stack gap="md">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchPlaceholder')}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
        />
        <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
          {filtered.map((opt) => (
            <label
              key={opt.id}
              className="flex items-start gap-3 rounded-md border p-3 cursor-pointer hover:bg-muted/40"
            >
              <Checkbox
                checked={selected.has(opt.id)}
                onCheckedChange={() => toggle(opt.id)}
              />
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate">
                  {opt.identifier ? `${opt.identifier} — ${opt.name}` : opt.name}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t('fromFramework', { name: opt.framework.name })}
                </p>
              </div>
            </label>
          ))}
        </div>
        <div className="flex justify-end pt-2">
          <Button
            onClick={handleSubmit}
            disabled={selected.size === 0 || isLinking}
          >
            {isLinking
              ? t('linking')
              : t('linkN', { count: selected.size || 0 })}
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
