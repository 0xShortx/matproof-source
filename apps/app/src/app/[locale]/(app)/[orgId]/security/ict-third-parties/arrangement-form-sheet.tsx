'use client';

import {
  deleteIctArrangementAction,
  saveIctArrangementAction,
} from '@/actions/ict-third-parties/save-arrangement';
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
} from '@matproof/ui/sheet';
import { Textarea } from '@matproof/ui/textarea';
import { ExternalLink, Loader2, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

export type IctArrangementInitial = {
  id?: string;
  vendorId: string;
  referenceNumber: string;
  functionIdentifier: string | null;
  ictServiceType: string | null;
  functionDescription: string | null;
  contractStartDate: string | null;
  contractEndDate: string | null;
  contractAutoRenewal: boolean;
  contractNoticeDays: number | null;
  contractCountry: string | null;
  supportsCif: boolean;
  substitutability: string | null;
  substitutabilityReason: string | null;
  hasExitStrategy: boolean;
  exitStrategyLastTestedAt: string | null;
  subcontractorSummary: string | null;
  isDiscontinued: boolean;
  discontinuationReason: string | null;
  discontinuationDate: string | null;
  notes: string | null;
};

interface Props {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  initial: IctArrangementInitial | null;
  vendors: Array<{ id: string; name: string; category: string }>;
}

const SUBSTITUTABILITY_OPTIONS = [
  'highly_substitutable',
  'substitutable',
  'not_substitutable',
  'not_assessed',
] as const;

const emptyValues: IctArrangementInitial = {
  vendorId: '',
  referenceNumber: '',
  functionIdentifier: null,
  ictServiceType: null,
  functionDescription: null,
  contractStartDate: null,
  contractEndDate: null,
  contractAutoRenewal: false,
  contractNoticeDays: null,
  contractCountry: null,
  supportsCif: false,
  substitutability: null,
  substitutabilityReason: null,
  hasExitStrategy: false,
  exitStrategyLastTestedAt: null,
  subcontractorSummary: null,
  isDiscontinued: false,
  discontinuationReason: null,
  discontinuationDate: null,
  notes: null,
};

function toDateInput(iso: string | null): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

export function IctArrangementFormSheet({ isOpen, onOpenChange, initial, vendors }: Props) {
  const t = useTranslations('securityHub.ictThirdParties.form');
  const params = useParams<{ locale: string; orgId: string }>();
  const orgId = params?.orgId ?? '';
  const locale = params?.locale ?? 'en';
  const hasNoVendors = vendors.length === 0;
  const [values, setValues] = useState<IctArrangementInitial>(initial ?? emptyValues);

  useEffect(() => {
    if (isOpen) setValues(initial ?? emptyValues);
  }, [isOpen, initial]);

  const save = useAction(saveIctArrangementAction, {
    onSuccess: ({ data }) => {
      toast.success(data?.action === 'created' ? t('createSuccess') : t('updateSuccess'));
      onOpenChange(false);
    },
    onError: () => toast.error(t('saveError')),
  });

  const del = useAction(deleteIctArrangementAction, {
    onSuccess: () => {
      toast.success(t('deleteSuccess'));
      onOpenChange(false);
    },
    onError: () => toast.error(t('deleteError')),
  });

  const update = <K extends keyof IctArrangementInitial>(
    key: K,
    val: IctArrangementInitial[K],
  ) => setValues((p) => ({ ...p, [key]: val }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save.execute({
      id: values.id,
      vendorId: values.vendorId,
      referenceNumber: values.referenceNumber,
      functionIdentifier: values.functionIdentifier,
      ictServiceType: values.ictServiceType,
      functionDescription: values.functionDescription,
      contractStartDate: values.contractStartDate,
      contractEndDate: values.contractEndDate,
      contractAutoRenewal: values.contractAutoRenewal,
      contractNoticeDays: values.contractNoticeDays,
      contractCountry: values.contractCountry,
      supportsCif: values.supportsCif,
      substitutability: (values.substitutability as (typeof SUBSTITUTABILITY_OPTIONS)[number]) ?? null,
      substitutabilityReason: values.substitutabilityReason,
      hasExitStrategy: values.hasExitStrategy,
      exitStrategyLastTestedAt: values.exitStrategyLastTestedAt,
      subcontractorSummary: values.subcontractorSummary,
      isDiscontinued: values.isDiscontinued,
      discontinuationReason: values.discontinuationReason,
      discontinuationDate: values.discontinuationDate,
      notes: values.notes,
    });
  };

  const handleDelete = () => {
    if (!values.id) return;
    if (typeof window === 'undefined') return;
    if (!window.confirm(t('confirmDelete', { ref: values.referenceNumber }))) return;
    del.execute({ id: values.id });
  };

  const isEdit = Boolean(initial?.id);
  const busy = save.isExecuting || del.isExecuting;

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>{isEdit ? t('editTitle') : t('createTitle')}</SheetTitle>
          <SheetDescription>{t('description')}</SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-4 overflow-y-auto pr-1">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="referenceNumber">{t('fields.referenceNumber')}</Label>
              <Input
                id="referenceNumber"
                value={values.referenceNumber}
                onChange={(e) => update('referenceNumber', e.target.value)}
                placeholder="ICT-2026-001"
                required
              />
            </div>
            <div>
              <Label htmlFor="vendor">{t('fields.vendor')}</Label>
              {hasNoVendors ? (
                <div className="mt-1 rounded-md border border-warning/30 bg-warning/10 p-3 text-sm">
                  <p className="font-medium text-warning-foreground">{t('fields.noVendorsTitle')}</p>
                  <p className="mt-1 text-xs text-warning-foreground">{t('fields.noVendorsHint')}</p>
                  <a
                    href={`/${locale}/${orgId}/vendors`}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-warning-foreground underline hover:opacity-80"
                  >
                    {t('fields.noVendorsCta')}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              ) : (
                <Select
                  value={values.vendorId}
                  onValueChange={(v) => update('vendorId', v)}
                >
                  <SelectTrigger id="vendor">
                    <SelectValue placeholder={t('fields.vendorPlaceholder')} />
                  </SelectTrigger>
                  <SelectContent>
                    {vendors.map((v) => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.name} <span className="text-xs text-muted-foreground">· {v.category}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>

          <div>
            <Label htmlFor="ictServiceType">{t('fields.ictServiceType')}</Label>
            <Input
              id="ictServiceType"
              placeholder="Cloud services — SaaS / Cybersecurity — SOC / Data management"
              value={values.ictServiceType ?? ''}
              onChange={(e) => update('ictServiceType', e.target.value)}
            />
            <p className="mt-1 text-xs text-muted-foreground">{t('fields.ictServiceTypeHint')}</p>
          </div>

          <div>
            <Label htmlFor="functionDescription">{t('fields.functionDescription')}</Label>
            <Textarea
              id="functionDescription"
              rows={3}
              value={values.functionDescription ?? ''}
              onChange={(e) => update('functionDescription', e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="contractStartDate">{t('fields.contractStart')}</Label>
              <Input
                id="contractStartDate"
                type="date"
                value={toDateInput(values.contractStartDate)}
                onChange={(e) => update('contractStartDate', e.target.value || null)}
              />
            </div>
            <div>
              <Label htmlFor="contractEndDate">{t('fields.contractEnd')}</Label>
              <Input
                id="contractEndDate"
                type="date"
                value={toDateInput(values.contractEndDate)}
                onChange={(e) => update('contractEndDate', e.target.value || null)}
              />
            </div>
            <div>
              <Label htmlFor="contractNoticeDays">{t('fields.noticeDays')}</Label>
              <Input
                id="contractNoticeDays"
                type="number"
                min={0}
                value={values.contractNoticeDays ?? ''}
                onChange={(e) =>
                  update('contractNoticeDays', e.target.value === '' ? null : parseInt(e.target.value, 10))
                }
              />
            </div>
            <div>
              <Label htmlFor="contractCountry">{t('fields.country')}</Label>
              <Input
                id="contractCountry"
                placeholder="DE"
                maxLength={2}
                value={values.contractCountry ?? ''}
                onChange={(e) => update('contractCountry', e.target.value.toUpperCase() || null)}
              />
            </div>
          </div>

          <label className="flex items-start gap-2">
            <Checkbox
              checked={values.contractAutoRenewal}
              onCheckedChange={(c) => update('contractAutoRenewal', c === true)}
              className="mt-1"
            />
            <span className="text-sm">{t('fields.autoRenewal')}</span>
          </label>

          {/* CIF support — drives DORA Art. 28(2) + 30 cascade */}
          <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3">
            <label className="flex items-start gap-3">
              <Checkbox
                checked={values.supportsCif}
                onCheckedChange={(c) => update('supportsCif', c === true)}
                className="mt-1"
              />
              <div>
                <p className="font-semibold">{t('fields.supportsCif')}</p>
                <p className="text-xs text-muted-foreground">{t('fields.supportsCifHint')}</p>
              </div>
            </label>
          </div>

          <div>
            <Label htmlFor="substitutability">{t('fields.substitutability')}</Label>
            <Select
              value={values.substitutability ?? '__none__'}
              onValueChange={(v) =>
                update('substitutability', v === '__none__' ? null : v)
              }
            >
              <SelectTrigger id="substitutability">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">{t('substitutability.unspecified')}</SelectItem>
                {SUBSTITUTABILITY_OPTIONS.map((s) => (
                  <SelectItem key={s} value={s}>
                    {t(`substitutability.${s}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {values.substitutability === 'not_substitutable' && (
              <div className="mt-2">
                <Label htmlFor="substitutabilityReason">{t('fields.substitutabilityReason')}</Label>
                <Textarea
                  id="substitutabilityReason"
                  rows={2}
                  value={values.substitutabilityReason ?? ''}
                  onChange={(e) => update('substitutabilityReason', e.target.value)}
                />
              </div>
            )}
          </div>

          <div className="rounded-md border border-warning/30 bg-warning/10 p-3 space-y-2">
            <label className="flex items-start gap-2">
              <Checkbox
                checked={values.hasExitStrategy}
                onCheckedChange={(c) => update('hasExitStrategy', c === true)}
                className="mt-1"
              />
              <div className="flex-1">
                <p className="font-medium">{t('fields.hasExitStrategy')}</p>
                <p className="text-xs text-muted-foreground">{t('fields.hasExitStrategyHint')}</p>
              </div>
            </label>
            {values.hasExitStrategy && (
              <div>
                <Label htmlFor="exitStrategyLastTestedAt">
                  {t('fields.exitStrategyLastTested')}
                </Label>
                <Input
                  id="exitStrategyLastTestedAt"
                  type="date"
                  value={toDateInput(values.exitStrategyLastTestedAt)}
                  onChange={(e) =>
                    update('exitStrategyLastTestedAt', e.target.value || null)
                  }
                />
              </div>
            )}
          </div>

          <div>
            <Label htmlFor="subcontractorSummary">{t('fields.subcontractors')}</Label>
            <Textarea
              id="subcontractorSummary"
              rows={2}
              value={values.subcontractorSummary ?? ''}
              onChange={(e) => update('subcontractorSummary', e.target.value)}
              placeholder={t('fields.subcontractorsPlaceholder')}
            />
          </div>

          {/* Discontinuation */}
          <div className="rounded-md border border-border p-3 space-y-2">
            <label className="flex items-start gap-2">
              <Checkbox
                checked={values.isDiscontinued}
                onCheckedChange={(c) => update('isDiscontinued', c === true)}
                className="mt-1"
              />
              <span className="text-sm font-medium">{t('fields.isDiscontinued')}</span>
            </label>
            {values.isDiscontinued && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <Label htmlFor="discontinuationDate">{t('fields.discontinuationDate')}</Label>
                  <Input
                    id="discontinuationDate"
                    type="date"
                    value={toDateInput(values.discontinuationDate)}
                    onChange={(e) =>
                      update('discontinuationDate', e.target.value || null)
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="discontinuationReason">{t('fields.discontinuationReason')}</Label>
                  <Input
                    id="discontinuationReason"
                    value={values.discontinuationReason ?? ''}
                    onChange={(e) => update('discontinuationReason', e.target.value || null)}
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <Label htmlFor="notes">{t('fields.notes')}</Label>
            <Textarea
              id="notes"
              rows={2}
              value={values.notes ?? ''}
              onChange={(e) => update('notes', e.target.value)}
            />
          </div>

          <SheetFooter className="flex-row justify-between gap-2">
            {isEdit ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleDelete}
                disabled={busy}
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                {t('delete')}
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={busy}
              >
                {t('cancel')}
              </Button>
              <Button type="submit" disabled={busy}>
                {save.isExecuting && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                {isEdit ? t('save') : t('create')}
              </Button>
            </div>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
