'use client';

import { updateDoraClassificationAction } from '@/actions/incidents/update-dora-classification';
import { MAX_EU_MEMBER_STATES } from '@/lib/incidents/dora-classifier';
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
import { Loader2, Settings2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

type DataLossType = 'confidentiality' | 'integrity' | 'availability' | 'authenticity';
type ReputationalLevel = 'none' | 'low' | 'medium' | 'high';

interface Initial {
  affectedClientsEstimate: number | null;
  affectedTransactionsCount: number | null;
  affectedMemberStatesCount: number | null;
  serviceDowntimeMinutes: number | null;
  reputationalImpactLevel: string | null;
  dataLossTypes: string[];
  criticalServicesAffected: boolean;
  economicImpactDirectEur: number | null;
  economicImpactIndirectEur: number | null;
}

const DATA_LOSS: DataLossType[] = ['confidentiality', 'integrity', 'availability', 'authenticity'];
const REPUTATIONAL: ReputationalLevel[] = ['none', 'low', 'medium', 'high'];

export function DoraClassificationSheet({
  incidentId,
  initial,
}: {
  incidentId: string;
  initial: Initial;
}) {
  const t = useTranslations('incidentManagement.dora');
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Initial>(initial);

  useEffect(() => {
    if (open) setValues(initial);
  }, [open, initial]);

  const save = useAction(updateDoraClassificationAction, {
    onSuccess: ({ data }) => {
      toast.success(
        data?.isMajor ? t('saveSuccessMajor') : t('saveSuccessNotMajor'),
      );
      setOpen(false);
    },
    onError: () => {
      toast.error(t('saveError'));
    },
  });

  const toggleDataLoss = (type: DataLossType) =>
    setValues((p) => {
      const next = new Set(p.dataLossTypes);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return { ...p, dataLossTypes: Array.from(next) };
    });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save.execute({
      incidentId,
      affectedClientsEstimate: values.affectedClientsEstimate ?? null,
      affectedTransactionsCount: values.affectedTransactionsCount ?? null,
      affectedMemberStatesCount: values.affectedMemberStatesCount ?? null,
      serviceDowntimeMinutes: values.serviceDowntimeMinutes ?? null,
      reputationalImpactLevel: (values.reputationalImpactLevel as ReputationalLevel) ?? null,
      dataLossTypes: values.dataLossTypes as DataLossType[],
      criticalServicesAffected: values.criticalServicesAffected,
      economicImpactDirectEur: values.economicImpactDirectEur ?? null,
      economicImpactIndirectEur: values.economicImpactIndirectEur ?? null,
    });
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm">
          <Settings2 className="mr-1.5 h-3.5 w-3.5" />
          {t('manageButton')}
        </Button>
      </SheetTrigger>
      <SheetContent className="flex w-full flex-col overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{t('sheetTitle')}</SheetTitle>
          <SheetDescription>{t('sheetDescription')}</SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-4 overflow-y-auto pr-1">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumberField
              id="clients"
              label={t('criteria.clients')}
              value={values.affectedClientsEstimate}
              onChange={(v) => setValues((p) => ({ ...p, affectedClientsEstimate: v }))}
            />
            <NumberField
              id="transactions"
              label={t('criteria.transactions')}
              value={values.affectedTransactionsCount}
              onChange={(v) => setValues((p) => ({ ...p, affectedTransactionsCount: v }))}
            />
            <NumberField
              id="memberStates"
              label={t('criteria.memberStates')}
              value={values.affectedMemberStatesCount}
              onChange={(v) => setValues((p) => ({ ...p, affectedMemberStatesCount: v }))}
              hint={t('criteria.memberStatesHint')}
              max={MAX_EU_MEMBER_STATES}
            />
            <NumberField
              id="downtime"
              label={t('criteria.downtime')}
              value={values.serviceDowntimeMinutes}
              onChange={(v) => setValues((p) => ({ ...p, serviceDowntimeMinutes: v }))}
              hint={t('criteria.downtimeHint')}
            />
            <NumberField
              id="economicDirect"
              label={t('criteria.economicDirect')}
              value={values.economicImpactDirectEur}
              onChange={(v) => setValues((p) => ({ ...p, economicImpactDirectEur: v }))}
              hint={t('criteria.economicDirectHint')}
              integer={false}
            />
            <NumberField
              id="economicIndirect"
              label={t('criteria.economicIndirect')}
              value={values.economicImpactIndirectEur}
              onChange={(v) => setValues((p) => ({ ...p, economicImpactIndirectEur: v }))}
              integer={false}
            />
          </div>

          <div>
            <Label htmlFor="reputational">{t('criteria.reputational')}</Label>
            <Select
              value={values.reputationalImpactLevel ?? '__none__'}
              onValueChange={(v) =>
                setValues((p) => ({
                  ...p,
                  reputationalImpactLevel: v === '__none__' ? null : v,
                }))
              }
            >
              <SelectTrigger id="reputational">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">{t('reputational.unspecified')}</SelectItem>
                {REPUTATIONAL.map((r) => (
                  <SelectItem key={r} value={r}>
                    {t(`reputational.${r}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>{t('criteria.dataLosses')}</Label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {DATA_LOSS.map((type) => (
                <label key={type} className="flex cursor-pointer items-center gap-2">
                  <Checkbox
                    checked={values.dataLossTypes.includes(type)}
                    onCheckedChange={() => toggleDataLoss(type)}
                  />
                  <span className="text-sm">{t(`dataLoss.${type}`)}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-md border border-warning/30 bg-warning/10 p-3">
            <label className="flex cursor-pointer items-start gap-3">
              <Checkbox
                checked={values.criticalServicesAffected}
                onCheckedChange={(c) =>
                  setValues((p) => ({ ...p, criticalServicesAffected: c === true }))
                }
                className="mt-1"
              />
              <div>
                <p className="font-medium">{t('criteria.criticalServicesLabel')}</p>
                <p className="text-xs text-muted-foreground">{t('criteria.criticalServicesHint')}</p>
              </div>
            </label>
          </div>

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

/**
 * `max` and `integer` mirror the action's Zod schema. Without them the input
 * happily submits values the server rejects — and since the safe-action client
 * throws on validation errors, that surfaced as a 500 rather than a field
 * message. Clamping here keeps the two in step.
 */
function NumberField({
  id,
  label,
  value,
  onChange,
  hint,
  max,
  integer = true,
}: {
  id: string;
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  hint?: string;
  max?: number;
  integer?: boolean;
}) {
  const handleChange = (raw: string) => {
    if (raw === '') {
      onChange(null);
      return;
    }
    const parsed = integer ? parseInt(raw, 10) : parseFloat(raw);
    if (Number.isNaN(parsed)) {
      onChange(null);
      return;
    }
    const clamped = Math.min(Math.max(parsed, 0), max ?? Number.MAX_SAFE_INTEGER);
    onChange(clamped);
  };

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        min={0}
        max={max}
        step={integer ? 1 : 'any'}
        value={value ?? ''}
        onChange={(e) => handleChange(e.target.value)}
      />
      {hint && <p className="mt-1 text-[10px] text-muted-foreground">{hint}</p>}
    </div>
  );
}
