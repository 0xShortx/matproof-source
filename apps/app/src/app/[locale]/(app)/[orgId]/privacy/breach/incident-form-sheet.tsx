'use client';

import {
  deleteBreachIncidentAction,
  saveBreachIncidentAction,
} from '@/actions/breach/save-incident';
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

const BREACH_TYPE_OPTIONS = [
  'CONFIDENTIALITY',
  'INTEGRITY',
  'AVAILABILITY',
] as const;

const STATUS_OPTIONS = [
  'DETECTED',
  'UNDER_ASSESSMENT',
  'CONTAINED',
  'AUTHORITY_NOTIFIED',
  'DATA_SUBJECTS_NOTIFIED',
  'NO_NOTIFICATION_REQUIRED',
  'CLOSED',
] as const;

const RISK_LEVEL_OPTIONS = ['HIGH', 'MEDIUM', 'LOW'] as const;

// Art. 33(1): supervisory authority notification within 72h of awareness.
const AUTHORITY_DEADLINE_MS = 72 * 60 * 60 * 1000;

export type BreachIncidentInitial = {
  id?: string;
  reference: string | null;
  title: string;
  status: (typeof STATUS_OPTIONS)[number];
  breachType: (typeof BREACH_TYPE_OPTIONS)[number];
  description: string | null;
  occurredAt: string | null;
  discoveredAt: string;
  authorityDeadline: string;
  dataSubjectCategories: string[];
  approxDataSubjects: number | null;
  dataCategories: string[];
  approxRecords: number | null;
  likelyConsequences: string | null;
  measuresTaken: string | null;
  dpoContact: string | null;
  riskLevel: (typeof RISK_LEVEL_OPTIONS)[number];
  riskAssessment: string | null;
  authorityNotificationRequired: boolean;
  authorityNotifiedAt: string | null;
  supervisoryAuthority: string | null;
  authorityReference: string | null;
  authorityDelayReason: string | null;
  dataSubjectsNotificationRequired: boolean;
  dataSubjectsNotifiedAt: string | null;
  dataSubjectsNotificationMethod: string | null;
  dataSubjectsExemption: string | null;
  notes: string | null;
};

interface Props {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  initial: BreachIncidentInitial | null;
}

const todayIso = () => new Date().toISOString();

const makeEmpty = (): BreachIncidentInitial => ({
  reference: null,
  title: '',
  status: 'DETECTED',
  breachType: 'CONFIDENTIALITY',
  description: null,
  occurredAt: null,
  discoveredAt: todayIso(),
  authorityDeadline: '',
  dataSubjectCategories: [],
  approxDataSubjects: null,
  dataCategories: [],
  approxRecords: null,
  likelyConsequences: null,
  measuresTaken: null,
  dpoContact: null,
  riskLevel: 'MEDIUM',
  riskAssessment: null,
  authorityNotificationRequired: true,
  authorityNotifiedAt: null,
  supervisoryAuthority: null,
  authorityReference: null,
  authorityDelayReason: null,
  dataSubjectsNotificationRequired: false,
  dataSubjectsNotifiedAt: null,
  dataSubjectsNotificationMethod: null,
  dataSubjectsExemption: null,
  notes: null,
});

// Arrays are edited as comma-separated text (like RoPA / DSAR).
const joinList = (list: string[]) => list.join(', ');
const splitList = (value: string) =>
  value
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

const toIntOrNull = (value: string): number | null => {
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  const n = Number.parseInt(trimmed, 10);
  return Number.isNaN(n) || n < 0 ? null : n;
};

export function BreachIncidentFormSheet({ isOpen, onOpenChange, initial }: Props) {
  const t = useTranslations('privacy.breach.form');
  const [values, setValues] = useState<BreachIncidentInitial>(
    initial ?? makeEmpty(),
  );

  useEffect(() => {
    if (isOpen) setValues(initial ?? makeEmpty());
  }, [isOpen, initial]);

  const save = useAction(saveBreachIncidentAction, {
    onSuccess: ({ data }) => {
      toast.success(
        data?.action === 'created' ? t('createSuccess') : t('updateSuccess'),
      );
      onOpenChange(false);
    },
    onError: () => toast.error(t('saveError')),
  });

  const del = useAction(deleteBreachIncidentAction, {
    onSuccess: () => {
      toast.success(t('deleteSuccess'));
      onOpenChange(false);
    },
    onError: () => toast.error(t('deleteError')),
  });

  const update = <K extends keyof BreachIncidentInitial>(
    key: K,
    val: BreachIncidentInitial[K],
  ) => setValues((p) => ({ ...p, [key]: val }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.title.trim()) {
      toast.error(t('titleRequired'));
      return;
    }
    save.execute({
      id: values.id,
      reference: values.reference,
      title: values.title,
      status: values.status,
      breachType: values.breachType,
      description: values.description,
      occurredAt: values.occurredAt ? values.occurredAt.slice(0, 10) : null,
      discoveredAt: values.discoveredAt ? values.discoveredAt.slice(0, 10) : null,
      dataSubjectCategories: values.dataSubjectCategories,
      approxDataSubjects: values.approxDataSubjects,
      dataCategories: values.dataCategories,
      approxRecords: values.approxRecords,
      likelyConsequences: values.likelyConsequences,
      measuresTaken: values.measuresTaken,
      dpoContact: values.dpoContact,
      riskLevel: values.riskLevel,
      riskAssessment: values.riskAssessment,
      authorityNotificationRequired: values.authorityNotificationRequired,
      authorityNotifiedAt: values.authorityNotifiedAt
        ? values.authorityNotifiedAt.slice(0, 10)
        : null,
      supervisoryAuthority: values.supervisoryAuthority,
      authorityReference: values.authorityReference,
      authorityDelayReason: values.authorityDelayReason,
      dataSubjectsNotificationRequired: values.dataSubjectsNotificationRequired,
      dataSubjectsNotifiedAt: values.dataSubjectsNotifiedAt
        ? values.dataSubjectsNotifiedAt.slice(0, 10)
        : null,
      dataSubjectsNotificationMethod: values.dataSubjectsNotificationMethod,
      dataSubjectsExemption: values.dataSubjectsExemption,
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

  // Computed 72h deadline preview (recalculated server-side on save).
  const computedDeadline = (() => {
    if (!values.discoveredAt) return '';
    const d = new Date(values.discoveredAt);
    if (Number.isNaN(d.getTime())) return '';
    return new Date(d.getTime() + AUTHORITY_DEADLINE_MS)
      .toISOString()
      .slice(0, 10);
  })();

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
          {/* ── Overview ── */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">{t('sections.overview')}</h3>
            <div>
              <Label htmlFor="title">{t('fields.title')}</Label>
              <Input
                id="title"
                value={values.title}
                onChange={(e) => update('title', e.target.value)}
                placeholder={t('fields.titlePlaceholder')}
                required
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="reference">{t('fields.reference')}</Label>
                <Input
                  id="reference"
                  value={values.reference ?? ''}
                  onChange={(e) => update('reference', e.target.value || null)}
                />
              </div>
              <div>
                <Label htmlFor="breachType">{t('fields.breachType')}</Label>
                <Select
                  value={values.breachType}
                  onValueChange={(v) =>
                    update(
                      'breachType',
                      v as BreachIncidentInitial['breachType'],
                    )
                  }
                >
                  <SelectTrigger id="breachType">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BREACH_TYPE_OPTIONS.map((b) => (
                      <SelectItem key={b} value={b}>
                        {t(`breachType.${b}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="status">{t('fields.status')}</Label>
                <Select
                  value={values.status}
                  onValueChange={(v) =>
                    update('status', v as BreachIncidentInitial['status'])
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
              <div>
                <Label htmlFor="riskLevel">{t('fields.riskLevel')}</Label>
                <Select
                  value={values.riskLevel}
                  onValueChange={(v) =>
                    update('riskLevel', v as BreachIncidentInitial['riskLevel'])
                  }
                >
                  <SelectTrigger id="riskLevel">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {RISK_LEVEL_OPTIONS.map((r) => (
                      <SelectItem key={r} value={r}>
                        {t(`riskLevel.${r}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label htmlFor="description">{t('fields.description')}</Label>
              <Textarea
                id="description"
                rows={2}
                value={values.description ?? ''}
                onChange={(e) => update('description', e.target.value || null)}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="occurredAt">{t('fields.occurredAt')}</Label>
                <Input
                  id="occurredAt"
                  type="date"
                  value={values.occurredAt ? values.occurredAt.slice(0, 10) : ''}
                  onChange={(e) => update('occurredAt', e.target.value || null)}
                />
              </div>
              <div>
                <Label htmlFor="discoveredAt">{t('fields.discoveredAt')}</Label>
                <Input
                  id="discoveredAt"
                  type="date"
                  value={
                    values.discoveredAt ? values.discoveredAt.slice(0, 10) : ''
                  }
                  onChange={(e) => update('discoveredAt', e.target.value)}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  {t('fields.discoveredAtHint')}
                </p>
              </div>
            </div>
            {computedDeadline ? (
              <div>
                <Label htmlFor="authorityDeadline">
                  {t('fields.authorityDeadline')}
                </Label>
                <Input
                  id="authorityDeadline"
                  type="date"
                  value={computedDeadline}
                  readOnly
                  disabled
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  {t('fields.authorityDeadlineHint')}
                </p>
              </div>
            ) : null}
          </div>

          {/* ── Affected data (Art. 33(3)(a)) ── */}
          <div className="space-y-3 rounded-md border border-border p-3">
            <h3 className="text-sm font-semibold">
              {t('sections.affectedData')}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="dataSubjectCategories">
                  {t('fields.dataSubjectCategories')}
                </Label>
                <Input
                  id="dataSubjectCategories"
                  value={joinList(values.dataSubjectCategories)}
                  onChange={(e) =>
                    update('dataSubjectCategories', splitList(e.target.value))
                  }
                  placeholder={t('fields.commaHint')}
                />
              </div>
              <div>
                <Label htmlFor="approxDataSubjects">
                  {t('fields.approxDataSubjects')}
                </Label>
                <Input
                  id="approxDataSubjects"
                  type="number"
                  min={0}
                  value={
                    values.approxDataSubjects === null
                      ? ''
                      : String(values.approxDataSubjects)
                  }
                  onChange={(e) =>
                    update('approxDataSubjects', toIntOrNull(e.target.value))
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="dataCategories">
                  {t('fields.dataCategories')}
                </Label>
                <Input
                  id="dataCategories"
                  value={joinList(values.dataCategories)}
                  onChange={(e) =>
                    update('dataCategories', splitList(e.target.value))
                  }
                  placeholder={t('fields.commaHint')}
                />
              </div>
              <div>
                <Label htmlFor="approxRecords">
                  {t('fields.approxRecords')}
                </Label>
                <Input
                  id="approxRecords"
                  type="number"
                  min={0}
                  value={
                    values.approxRecords === null
                      ? ''
                      : String(values.approxRecords)
                  }
                  onChange={(e) =>
                    update('approxRecords', toIntOrNull(e.target.value))
                  }
                />
              </div>
            </div>
          </div>

          {/* ── Assessment ── */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">{t('sections.assessment')}</h3>
            <div>
              <Label htmlFor="likelyConsequences">
                {t('fields.likelyConsequences')}
              </Label>
              <Textarea
                id="likelyConsequences"
                rows={2}
                value={values.likelyConsequences ?? ''}
                onChange={(e) =>
                  update('likelyConsequences', e.target.value || null)
                }
              />
            </div>
            <div>
              <Label htmlFor="measuresTaken">{t('fields.measuresTaken')}</Label>
              <Textarea
                id="measuresTaken"
                rows={2}
                value={values.measuresTaken ?? ''}
                onChange={(e) => update('measuresTaken', e.target.value || null)}
              />
            </div>
            <div>
              <Label htmlFor="riskAssessment">
                {t('fields.riskAssessment')}
              </Label>
              <Textarea
                id="riskAssessment"
                rows={2}
                value={values.riskAssessment ?? ''}
                onChange={(e) =>
                  update('riskAssessment', e.target.value || null)
                }
              />
            </div>
            <div>
              <Label htmlFor="dpoContact">{t('fields.dpoContact')}</Label>
              <Input
                id="dpoContact"
                value={values.dpoContact ?? ''}
                onChange={(e) => update('dpoContact', e.target.value || null)}
              />
            </div>
          </div>

          {/* ── Art. 33 authority notification ── */}
          <div className="space-y-3 rounded-md border border-border p-3">
            <h3 className="text-sm font-semibold">
              {t('sections.authorityNotification')}
            </h3>
            <label className="flex items-start gap-2">
              <Checkbox
                checked={values.authorityNotificationRequired}
                onCheckedChange={(c) =>
                  update('authorityNotificationRequired', c === true)
                }
                className="mt-1"
              />
              <div className="flex-1">
                <p className="font-medium">
                  {t('fields.authorityNotificationRequired')}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('fields.authorityNotificationRequiredHint')}
                </p>
              </div>
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="authorityNotifiedAt">
                  {t('fields.authorityNotifiedAt')}
                </Label>
                <Input
                  id="authorityNotifiedAt"
                  type="date"
                  value={
                    values.authorityNotifiedAt
                      ? values.authorityNotifiedAt.slice(0, 10)
                      : ''
                  }
                  onChange={(e) =>
                    update('authorityNotifiedAt', e.target.value || null)
                  }
                />
              </div>
              <div>
                <Label htmlFor="supervisoryAuthority">
                  {t('fields.supervisoryAuthority')}
                </Label>
                <Input
                  id="supervisoryAuthority"
                  value={values.supervisoryAuthority ?? ''}
                  onChange={(e) =>
                    update('supervisoryAuthority', e.target.value || null)
                  }
                  placeholder={t('fields.supervisoryAuthorityPlaceholder')}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="authorityReference">
                {t('fields.authorityReference')}
              </Label>
              <Input
                id="authorityReference"
                value={values.authorityReference ?? ''}
                onChange={(e) =>
                  update('authorityReference', e.target.value || null)
                }
              />
            </div>
            <div>
              <Label htmlFor="authorityDelayReason">
                {t('fields.authorityDelayReason')}
              </Label>
              <Textarea
                id="authorityDelayReason"
                rows={2}
                value={values.authorityDelayReason ?? ''}
                onChange={(e) =>
                  update('authorityDelayReason', e.target.value || null)
                }
                placeholder={t('fields.authorityDelayReasonPlaceholder')}
              />
            </div>
          </div>

          {/* ── Art. 34 data-subject notification ── */}
          <div className="space-y-3 rounded-md border border-border p-3">
            <h3 className="text-sm font-semibold">
              {t('sections.dataSubjectNotification')}
            </h3>
            <label className="flex items-start gap-2">
              <Checkbox
                checked={values.dataSubjectsNotificationRequired}
                onCheckedChange={(c) =>
                  update('dataSubjectsNotificationRequired', c === true)
                }
                className="mt-1"
              />
              <div className="flex-1">
                <p className="font-medium">
                  {t('fields.dataSubjectsNotificationRequired')}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('fields.dataSubjectsNotificationRequiredHint')}
                </p>
              </div>
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="dataSubjectsNotifiedAt">
                  {t('fields.dataSubjectsNotifiedAt')}
                </Label>
                <Input
                  id="dataSubjectsNotifiedAt"
                  type="date"
                  value={
                    values.dataSubjectsNotifiedAt
                      ? values.dataSubjectsNotifiedAt.slice(0, 10)
                      : ''
                  }
                  onChange={(e) =>
                    update('dataSubjectsNotifiedAt', e.target.value || null)
                  }
                />
              </div>
              <div>
                <Label htmlFor="dataSubjectsNotificationMethod">
                  {t('fields.dataSubjectsNotificationMethod')}
                </Label>
                <Input
                  id="dataSubjectsNotificationMethod"
                  value={values.dataSubjectsNotificationMethod ?? ''}
                  onChange={(e) =>
                    update(
                      'dataSubjectsNotificationMethod',
                      e.target.value || null,
                    )
                  }
                  placeholder={t(
                    'fields.dataSubjectsNotificationMethodPlaceholder',
                  )}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="dataSubjectsExemption">
                {t('fields.dataSubjectsExemption')}
              </Label>
              <Textarea
                id="dataSubjectsExemption"
                rows={2}
                value={values.dataSubjectsExemption ?? ''}
                onChange={(e) =>
                  update('dataSubjectsExemption', e.target.value || null)
                }
                placeholder={t('fields.dataSubjectsExemptionPlaceholder')}
              />
            </div>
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
