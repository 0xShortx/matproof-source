'use client';

import { saveAssetDependenciesAction } from '@/actions/assets/save-asset-dependencies';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import { Checkbox } from '@matproof/ui/checkbox';
import { Input } from '@matproof/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@matproof/ui/sheet';
import { Loader2, Network } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

type AssetOption = {
  id: string;
  code: string;
  name: string;
  type: string;
};

interface Props {
  assetId: string;
  candidates: AssetOption[]; // all other assets in the org
  initial: string[]; // ids currently in dependsOn
}

export function DependencyEditorSheet({ assetId, candidates, initial }: Props) {
  const t = useTranslations('securityHub.assets.dependencyEditor');
  const tType = useTranslations('securityHub.assets.types');
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initial));

  const save = useAction(saveAssetDependenciesAction, {
    onSuccess: () => {
      toast.success(t('saveSuccess'));
      setOpen(false);
    },
    onError: ({ error }) => {
      const message = error?.serverError ?? t('saveError');
      toast.error(message);
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length === 0) return candidates;
    return candidates.filter(
      (a) => a.code.toLowerCase().includes(q) || a.name.toLowerCase().includes(q),
    );
  }, [candidates, search]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const handleOpenChange = (isOpen: boolean) => {
    if (isOpen) {
      setSelected(new Set(initial));
      setSearch('');
    }
    setOpen(isOpen);
  };

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm">
          <Network className="mr-1.5 h-3.5 w-3.5" />
          {t('manage')}
        </Button>
      </SheetTrigger>
      <SheetContent className="flex w-full flex-col sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{t('title')}</SheetTitle>
          <SheetDescription>{t('description')}</SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-3 overflow-hidden">
          <Input
            placeholder={t('searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            {t('selectedCount', { count: selected.size })}
          </p>

          <div className="flex-1 space-y-1 overflow-y-auto pr-2">
            {filtered.map((opt) => (
              <label
                key={opt.id}
                className="flex cursor-pointer items-start gap-3 rounded-md border border-transparent p-2 hover:border-border hover:bg-muted/30"
              >
                <Checkbox
                  checked={selected.has(opt.id)}
                  onCheckedChange={() => toggle(opt.id)}
                  className="mt-1"
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-medium">{opt.code}</span>
                    <span className="text-sm">{opt.name}</span>
                  </div>
                  <Badge variant="outline" className="mt-1 text-[10px]">
                    {tType(opt.type)}
                  </Badge>
                </div>
              </label>
            ))}
            {filtered.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">{t('emptyState')}</p>
            )}
          </div>
        </div>

        <SheetFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={save.isExecuting}>
            {t('cancel')}
          </Button>
          <Button
            onClick={() => save.execute({ assetId, dependsOnIds: Array.from(selected) })}
            disabled={save.isExecuting}
          >
            {save.isExecuting && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            {t('save')}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
