'use client';

import { saveRiskBsiThreatsAction } from '@/actions/risks/save-risk-bsi-threats';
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
import { Loader2, Settings2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

type ThreatOption = {
  id: string;
  code: string;
  titleDe: string;
  titleEn: string;
  category: string;
  cia: string[];
};

interface BsiThreatsManageSheetProps {
  riskId: string;
  allThreats: ThreatOption[];
  attached: string[];
}

export function BsiThreatsManageSheet({ riskId, allThreats, attached }: BsiThreatsManageSheetProps) {
  const t = useTranslations('risks.bsiThreats');
  const tCat = useTranslations('securityHub.threatCatalog.categories');
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(() => new Set(attached));

  const save = useAction(saveRiskBsiThreatsAction, {
    onSuccess: () => {
      toast.success(t('saveSuccess'));
      setOpen(false);
    },
    onError: () => {
      toast.error(t('saveError'));
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length === 0) return allThreats;
    return allThreats.filter(
      (tt) =>
        tt.code.toLowerCase().includes(q) ||
        tt.titleDe.toLowerCase().includes(q) ||
        tt.titleEn.toLowerCase().includes(q),
    );
  }, [allThreats, search]);

  const handleToggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSave = () => {
    save.execute({ riskId, threatIds: Array.from(selected) });
  };

  const handleOpenChange = (isOpen: boolean) => {
    if (isOpen) {
      // Reset to the latest attached state every time the sheet opens
      setSelected(new Set(attached));
      setSearch('');
    }
    setOpen(isOpen);
  };

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm">
          <Settings2 className="mr-1.5 h-3.5 w-3.5" />
          {t('manage')}
        </Button>
      </SheetTrigger>
      <SheetContent className="flex w-full flex-col sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{t('sheet.title')}</SheetTitle>
          <SheetDescription>{t('sheet.description')}</SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-3 overflow-hidden">
          <Input
            placeholder={t('sheet.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <p className="text-xs text-muted-foreground">
            {t('sheet.selectedCount', { count: selected.size })}
          </p>

          <div className="flex-1 space-y-1 overflow-y-auto pr-2">
            {filtered.map((threat) => (
              <label
                key={threat.id}
                className="flex cursor-pointer items-start gap-3 rounded-md border border-transparent p-2 hover:border-border hover:bg-muted/30"
              >
                <Checkbox
                  checked={selected.has(threat.id)}
                  onCheckedChange={() => handleToggle(threat.id)}
                  className="mt-1"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-medium">{threat.code}</span>
                    <span className="text-sm font-medium">{threat.titleDe}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <Badge variant="outline" className="h-5 text-[10px]">
                      {tCat(threat.category.replace('-', '_'))}
                    </Badge>
                    {threat.cia.map((letter) => (
                      <span
                        key={letter}
                        className="rounded border border-border bg-muted px-1 py-0 font-mono text-[9px]"
                      >
                        {letter}
                      </span>
                    ))}
                  </div>
                </div>
              </label>
            ))}

            {filtered.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {t('sheet.emptyState')}
              </p>
            )}
          </div>
        </div>

        <SheetFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={save.isExecuting}>
            {t('sheet.cancel')}
          </Button>
          <Button onClick={handleSave} disabled={save.isExecuting}>
            {save.isExecuting && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            {t('sheet.save')}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
