'use client';

import { updateIncidentResponseAction } from '@/actions/incidents/update-incident-response';
import { Button } from '@matproof/ui/button';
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
import { ClipboardList, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

const STATUSES = [
  'open',
  'detected',
  'investigating',
  'contained',
  'resolved',
  'closed',
] as const;

type IncidentStatus = (typeof STATUSES)[number];

interface Initial {
  status: string;
  rootCause: string | null;
  containmentActions: string | null;
  resolutionNotes: string | null;
  lessonsLearned: string | null;
  actualRecoveryTime: number | null;
}

export function IncidentResponseSheet({
  incidentId,
  initial,
}: {
  incidentId: string;
  initial: Initial;
}) {
  const t = useTranslations('incidentManagement');
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Initial>(initial);

  useEffect(() => {
    if (open) setValues(initial);
  }, [open, initial]);

  const save = useAction(updateIncidentResponseAction, {
    onSuccess: ({ data }) => {
      // A required initial BaFin report that is still unrecorded is worth
      // saying out loud rather than burying, so warn instead of a plain success.
      if (data?.bafinReportOutstanding) {
        toast.warning(t('response.bafinOutstanding'));
      } else {
        toast.success(t('response.saveSuccess'));
      }
      setOpen(false);
    },
    onError: ({ error }) => {
      toast.error(error?.serverError ?? t('response.saveError'));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save.execute({
      incidentId,
      status: values.status as IncidentStatus,
      rootCause: values.rootCause || null,
      containmentActions: values.containmentActions || null,
      resolutionNotes: values.resolutionNotes || null,
      lessonsLearned: values.lessonsLearned || null,
      actualRecoveryTime: values.actualRecoveryTime ?? null,
    });
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm">
          <ClipboardList className="mr-1.5 h-3.5 w-3.5" />
          {t('response.manageButton')}
        </Button>
      </SheetTrigger>
      <SheetContent className="flex w-full flex-col overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{t('response.sheetTitle')}</SheetTitle>
          <SheetDescription>{t('response.sheetDescription')}</SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-4 overflow-y-auto pr-1">
          <div>
            <Label htmlFor="incident-status">{t('response.statusLabel')}</Label>
            <Select
              value={values.status}
              onValueChange={(v) => setValues((p) => ({ ...p, status: v }))}
            >
              <SelectTrigger id="incident-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {t(`response.statuses.${s}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <TextField
            id="rootCause"
            label={t('rootCause')}
            placeholder={t('response.rootCausePlaceholder')}
            value={values.rootCause}
            onChange={(v) => setValues((p) => ({ ...p, rootCause: v }))}
          />
          <TextField
            id="containmentActions"
            label={t('containmentActions')}
            placeholder={t('response.containmentPlaceholder')}
            value={values.containmentActions}
            onChange={(v) => setValues((p) => ({ ...p, containmentActions: v }))}
          />
          <TextField
            id="resolutionNotes"
            label={t('resolution')}
            placeholder={t('response.resolutionPlaceholder')}
            value={values.resolutionNotes}
            onChange={(v) => setValues((p) => ({ ...p, resolutionNotes: v }))}
          />
          <TextField
            id="lessonsLearned"
            label={t('lessonsLearned')}
            placeholder={t('response.lessonsPlaceholder')}
            value={values.lessonsLearned}
            onChange={(v) => setValues((p) => ({ ...p, lessonsLearned: v }))}
          />

          <div>
            <Label htmlFor="actualRecoveryTime">{t('actualRecovery')}</Label>
            <Input
              id="actualRecoveryTime"
              type="number"
              min={0}
              step={1}
              value={values.actualRecoveryTime ?? ''}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw === '') {
                  setValues((p) => ({ ...p, actualRecoveryTime: null }));
                  return;
                }
                const parsed = parseInt(raw, 10);
                setValues((p) => ({
                  ...p,
                  actualRecoveryTime: Number.isNaN(parsed) ? null : Math.max(parsed, 0),
                }));
              }}
            />
          </div>

          <SheetFooter className="mt-auto flex-row justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t('dora.cancel')}
            </Button>
            <Button type="submit" disabled={save.status === 'executing'}>
              {save.status === 'executing' && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              {t('response.save')}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function TextField({
  id,
  label,
  placeholder,
  value,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string | null;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        rows={3}
        placeholder={placeholder}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
