'use client';

import {
  deleteDsarRequestAction,
  saveDsarRequestAction,
} from '@/actions/dsar/save-request';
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
import { Loader2, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

const REQUEST_TYPE_OPTIONS = [
  'ACCESS',
  'RECTIFICATION',
  'ERASURE',
  'RESTRICTION',
  'PORTABILITY',
  'OBJECTION',
  'AUTOMATED_DECISION',
] as const;

const STATUS_OPTIONS = [
  'RECEIVED',
  'IDENTITY_VERIFICATION',
  'IN_PROGRESS',
  'FULFILLED',
  'PARTIALLY_FULFILLED',
  'REFUSED',
  'WITHDRAWN',
] as const;

export type DsarRequestInitial = {
  id?: string;
  requestType: (typeof REQUEST_TYPE_OPTIONS)[number];
  status: (typeof STATUS_OPTIONS)[number];
  requesterName: string | null;
  requesterEmail: string | null;
  requesterDetails: string | null;
  identityVerified: boolean;
  identityVerificationNote: string | null;
  receivedAt: string;
  dueAt: string;
  extended: boolean;
  extendedUntil: string | null;
  extensionReason: string | null;
  responseSummary: string | null;
  refusalReason: string | null;
  notes: string | null;
};

interface Props {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  initial: DsarRequestInitial | null;
}

const todayIso = () => new Date().toISOString();

const makeEmpty = (): DsarRequestInitial => ({
  requestType: 'ACCESS',
  status: 'RECEIVED',
  requesterName: null,
  requesterEmail: null,
  requesterDetails: null,
  identityVerified: false,
  identityVerificationNote: null,
  receivedAt: todayIso(),
  dueAt: '',
  extended: false,
  extendedUntil: null,
  extensionReason: null,
  responseSummary: null,
  refusalReason: null,
  notes: null,
});

export function DsarRequestFormSheet({ isOpen, onOpenChange, initial }: Props) {
  const t = useTranslations('privacy.dsar.form');
  const [values, setValues] = useState<DsarRequestInitial>(
    initial ?? makeEmpty(),
  );

  useEffect(() => {
    if (isOpen) setValues(initial ?? makeEmpty());
  }, [isOpen, initial]);

  const save = useAction(saveDsarRequestAction, {
    onSuccess: ({ data }) => {
      toast.success(
        data?.action === 'created' ? t('createSuccess') : t('updateSuccess'),
      );
      onOpenChange(false);
    },
    onError: () => toast.error(t('saveError')),
  });

  const del = useAction(deleteDsarRequestAction, {
    onSuccess: () => {
      toast.success(t('deleteSuccess'));
      onOpenChange(false);
    },
    onError: () => toast.error(t('deleteError')),
  });

  const update = <K extends keyof DsarRequestInitial>(
    key: K,
    val: DsarRequestInitial[K],
  ) => setValues((p) => ({ ...p, [key]: val }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save.execute({
      id: values.id,
      requestType: values.requestType,
      status: values.status,
      requesterName: values.requesterName,
      requesterEmail: values.requesterEmail,
      requesterDetails: values.requesterDetails,
      identityVerified: values.identityVerified,
      identityVerificationNote: values.identityVerificationNote,
      receivedAt: values.receivedAt ? values.receivedAt.slice(0, 10) : null,
      extended: values.extended,
      extensionReason: values.extensionReason,
      responseSummary: values.responseSummary,
      refusalReason: values.refusalReason,
      notes: values.notes,
    });
  };

  const handleDelete = () => {
    if (!values.id) return;
    if (typeof window === 'undefined') return;
    if (!window.confirm(t('confirmDelete'))) return;
    del.execute({ id: values.id });
  };

  const isEdit = Boolean(initial?.id);
  const busy = save.isExecuting || del.isExecuting;

  // Effective deadline stored on the record (recalculated server-side on save).
  const effectiveDue = values.extendedUntil ?? values.dueAt;

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>{isEdit ? t('editTitle') : t('createTitle')}</SheetTitle>
          <SheetDescription>{t('description')}</SheetDescription>
        </SheetHeader>

        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col gap-4 overflow-y-auto pr-1"
        >
          {/* Right exercised (Art. 15–22) + lifecycle status */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="requestType">{t('fields.requestType')}</Label>
              <Select
                value={values.requestType}
                onValueChange={(v) =>
                  update('requestType', v as DsarRequestInitial['requestType'])
                }
              >
                <SelectTrigger id="requestType">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REQUEST_TYPE_OPTIONS.map((r) => (
                    <SelectItem key={r} value={r}>
                      {t(`requestType.${r}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="status">{t('fields.status')}</Label>
              <Select
                value={values.status}
                onValueChange={(v) =>
                  update('status', v as DsarRequestInitial['status'])
                }
              >
                <SelectTrigger id="status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {t(`status.${s}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Requester (data subject) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="requesterName">{t('fields.requesterName')}</Label>
              <Input
                id="requesterName"
                value={values.requesterName ?? ''}
                onChange={(e) => update('requesterName', e.target.value || null)}
              />
            </div>
            <div>
              <Label htmlFor="requesterEmail">
                {t('fields.requesterEmail')}
              </Label>
              <Input
                id="requesterEmail"
                type="email"
                value={values.requesterEmail ?? ''}
                onChange={(e) =>
                  update('requesterEmail', e.target.value || null)
                }
              />
            </div>
          </div>

          <div>
            <Label htmlFor="requesterDetails">
              {t('fields.requesterDetails')}
            </Label>
            <Textarea
              id="requesterDetails"
              rows={2}
              value={values.requesterDetails ?? ''}
              onChange={(e) =>
                update('requesterDetails', e.target.value || null)
              }
              placeholder={t('fields.requesterDetailsPlaceholder')}
            />
          </div>

          {/* Art. 12(3) SLA clock */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="receivedAt">{t('fields.receivedAt')}</Label>
              <Input
                id="receivedAt"
                type="date"
                value={values.receivedAt ? values.receivedAt.slice(0, 10) : ''}
                onChange={(e) => update('receivedAt', e.target.value)}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                {t('fields.receivedAtHint')}
              </p>
            </div>
            {isEdit && effectiveDue ? (
              <div>
                <Label htmlFor="dueAt">{t('fields.dueAt')}</Label>
                <Input
                  id="dueAt"
                  type="date"
                  value={effectiveDue.slice(0, 10)}
                  readOnly
                  disabled
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  {t('fields.dueAtHint')}
                </p>
              </div>
            ) : null}
          </div>

          {/* Identity verification — Art. 12(6) */}
          <div className="rounded-md border border-border p-3 space-y-2">
            <label className="flex items-start gap-2">
              <Checkbox
                checked={values.identityVerified}
                onCheckedChange={(c) => update('identityVerified', c === true)}
                className="mt-1"
              />
              <div className="flex-1">
                <p className="font-medium">{t('fields.identityVerified')}</p>
                <p className="text-xs text-muted-foreground">
                  {t('fields.identityVerifiedHint')}
                </p>
              </div>
            </label>
            <div>
              <Label htmlFor="identityVerificationNote">
                {t('fields.identityVerificationNote')}
              </Label>
              <Input
                id="identityVerificationNote"
                value={values.identityVerificationNote ?? ''}
                onChange={(e) =>
                  update('identityVerificationNote', e.target.value || null)
                }
              />
            </div>
          </div>

          {/* Extension — Art. 12(3) two further months */}
          <div className="rounded-md border border-border p-3 space-y-2">
            <label className="flex items-start gap-2">
              <Checkbox
                checked={values.extended}
                onCheckedChange={(c) => update('extended', c === true)}
                className="mt-1"
              />
              <div className="flex-1">
                <p className="font-medium">{t('fields.extended')}</p>
                <p className="text-xs text-muted-foreground">
                  {t('fields.extendedHint')}
                </p>
              </div>
            </label>
            {values.extended && (
              <div>
                <Label htmlFor="extensionReason">
                  {t('fields.extensionReason')}
                </Label>
                <Textarea
                  id="extensionReason"
                  rows={2}
                  value={values.extensionReason ?? ''}
                  onChange={(e) =>
                    update('extensionReason', e.target.value || null)
                  }
                  placeholder={t('fields.extensionReasonPlaceholder')}
                />
              </div>
            )}
          </div>

          {/* Outcome */}
          <div>
            <Label htmlFor="responseSummary">
              {t('fields.responseSummary')}
            </Label>
            <Textarea
              id="responseSummary"
              rows={2}
              value={values.responseSummary ?? ''}
              onChange={(e) =>
                update('responseSummary', e.target.value || null)
              }
            />
          </div>

          <div>
            <Label htmlFor="refusalReason">{t('fields.refusalReason')}</Label>
            <Textarea
              id="refusalReason"
              rows={2}
              value={values.refusalReason ?? ''}
              onChange={(e) => update('refusalReason', e.target.value || null)}
              placeholder={t('fields.refusalReasonPlaceholder')}
            />
          </div>

          <div>
            <Label htmlFor="notes">{t('fields.notes')}</Label>
            <Textarea
              id="notes"
              rows={2}
              value={values.notes ?? ''}
              onChange={(e) => update('notes', e.target.value || null)}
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
                {save.isExecuting && (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                )}
                {isEdit ? t('save') : t('create')}
              </Button>
            </div>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
