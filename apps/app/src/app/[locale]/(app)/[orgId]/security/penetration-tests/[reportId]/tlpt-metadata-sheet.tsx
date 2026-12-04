'use client';

import { setTlptMetadataAction } from '@/actions/pentest/set-tlpt-metadata';
import { Button } from '@matproof/ui/button';
import { Checkbox } from '@matproof/ui/checkbox';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@matproof/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@matproof/ui/sheet';
import { Textarea } from '@matproof/ui/textarea';
import { Crosshair, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

type Initial = {
  isTlpt: boolean;
  tlptScenario: string | null;
  tlptTier: string | null;
  threatActorRef: string | null;
};

const TIER_OPTIONS = ['threat_intelligence', 'red_team', 'full_tiber_eu'] as const;

export function TlptMetadataSheet({
  providerRunId,
  initial,
}: {
  providerRunId: string;
  initial: Initial;
}) {
  const t = useTranslations('securityHub.pentestTlpt');
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Initial>(initial);

  useEffect(() => {
    if (open) setValues(initial);
  }, [open, initial]);

  const save = useAction(setTlptMetadataAction, {
    onSuccess: () => {
      toast.success(t('saveSuccess'));
      setOpen(false);
    },
    onError: () => {
      toast.error(t('saveError'));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save.execute({
      providerRunId,
      isTlpt: values.isTlpt,
      tlptScenario: values.tlptScenario,
      tlptTier: values.tlptTier,
      threatActorRef: values.threatActorRef,
    });
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm">
          <Crosshair className="mr-1.5 h-3.5 w-3.5" />
          {t('manageButton')}
        </Button>
      </SheetTrigger>
      <SheetContent className="flex w-full flex-col sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{t('sheetTitle')}</SheetTitle>
          <SheetDescription>{t('sheetDescription')}</SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-4 overflow-y-auto">
          <div className="flex items-start gap-3 rounded-md border border-destructive/30 bg-destructive/10 p-3">
            <Checkbox
              id="isTlpt"
              checked={values.isTlpt}
              onCheckedChange={(c) => setValues((p) => ({ ...p, isTlpt: c === true }))}
              className="mt-1"
            />
            <div className="flex-1">
              <Label htmlFor="isTlpt" className="cursor-pointer font-semibold">
                {t('flagLabel')}
              </Label>
              <p className="mt-1 text-xs text-muted-foreground">{t('flagHint')}</p>
            </div>
          </div>

          {values.isTlpt && (
            <>
              <div>
                <Label htmlFor="scenario">{t('scenarioLabel')}</Label>
                <Textarea
                  id="scenario"
                  rows={3}
                  placeholder={t('scenarioPlaceholder')}
                  value={values.tlptScenario ?? ''}
                  onChange={(e) =>
                    setValues((p) => ({ ...p, tlptScenario: e.target.value }))
                  }
                />
                <p className="mt-1 text-xs text-muted-foreground">{t('scenarioHint')}</p>
              </div>

              <div>
                <Label htmlFor="tier">{t('tierLabel')}</Label>
                <Select
                  value={values.tlptTier ?? '__none__'}
                  onValueChange={(v) =>
                    setValues((p) => ({ ...p, tlptTier: v === '__none__' ? null : v }))
                  }
                >
                  <SelectTrigger id="tier">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">{t('tierNone')}</SelectItem>
                    {TIER_OPTIONS.map((tt) => (
                      <SelectItem key={tt} value={tt}>
                        {t(`tier.${tt}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="threatActor">{t('threatActorLabel')}</Label>
                <Input
                  id="threatActor"
                  placeholder="FIN7 / APT29 / G0008"
                  value={values.threatActorRef ?? ''}
                  onChange={(e) =>
                    setValues((p) => ({ ...p, threatActorRef: e.target.value }))
                  }
                />
                <p className="mt-1 text-xs text-muted-foreground">{t('threatActorHint')}</p>
              </div>
            </>
          )}

          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={save.isExecuting}
            >
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={save.isExecuting}>
              {save.isExecuting && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              {t('save')}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
