'use client';

import {
  deleteRopaRecordAction,
  saveRopaRecordAction,
} from '@/actions/ropa/save-record';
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

const ROLE_OPTIONS = ['CONTROLLER', 'PROCESSOR'] as const;
const STATUS_OPTIONS = [
  'DRAFT',
  'IN_REVIEW',
  'APPROVED',
  'NEEDS_UPDATE',
  'ARCHIVED',
] as const;
const LEGAL_BASIS_OPTIONS = [
  'CONSENT',
  'CONTRACT',
  'LEGAL_OBLIGATION',
  'VITAL_INTERESTS',
  'PUBLIC_INTEREST',
  'LEGITIMATE_INTERESTS',
] as const;

export type RopaRecordInitial = {
  id?: string;
  role: (typeof ROLE_OPTIONS)[number];
  status: (typeof STATUS_OPTIONS)[number];
  activityName: string;
  controllerName: string | null;
  jointControllerName: string | null;
  representativeName: string | null;
  dpoContact: string | null;
  purpose: string | null;
  legalBasis: string | null;
  legalBasisNote: string | null;
  dataSubjectCategories: string[];
  dataCategories: string[];
  specialCategories: boolean;
  specialCategoryBasis: string | null;
  recipientCategories: string[];
  processingCategories: string[];
  transfersOutsideEea: boolean;
  transferDestinations: string[];
  transferMechanism: string | null;
  transferSafeguards: string | null;
  retentionPeriod: string | null;
  technicalMeasures: string[];
  organizationalMeasures: string[];
  notes: string | null;
};

interface Props {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  initial: RopaRecordInitial | null;
}

const emptyValues: RopaRecordInitial = {
  role: 'CONTROLLER',
  status: 'DRAFT',
  activityName: '',
  controllerName: null,
  jointControllerName: null,
  representativeName: null,
  dpoContact: null,
  purpose: null,
  legalBasis: null,
  legalBasisNote: null,
  dataSubjectCategories: [],
  dataCategories: [],
  specialCategories: false,
  specialCategoryBasis: null,
  recipientCategories: [],
  processingCategories: [],
  transfersOutsideEea: false,
  transferDestinations: [],
  transferMechanism: null,
  transferSafeguards: null,
  retentionPeriod: null,
  technicalMeasures: [],
  organizationalMeasures: [],
  notes: null,
};

const toCsv = (arr: string[]) => arr.join(', ');
const fromCsv = (v: string) =>
  v
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

export function RopaRecordFormSheet({ isOpen, onOpenChange, initial }: Props) {
  const t = useTranslations('privacy.ropa.form');
  const [values, setValues] = useState<RopaRecordInitial>(initial ?? emptyValues);

  useEffect(() => {
    if (isOpen) setValues(initial ?? emptyValues);
  }, [isOpen, initial]);

  const save = useAction(saveRopaRecordAction, {
    onSuccess: ({ data }) => {
      toast.success(data?.action === 'created' ? t('createSuccess') : t('updateSuccess'));
      onOpenChange(false);
    },
    onError: () => toast.error(t('saveError')),
  });

  const del = useAction(deleteRopaRecordAction, {
    onSuccess: () => {
      toast.success(t('deleteSuccess'));
      onOpenChange(false);
    },
    onError: () => toast.error(t('deleteError')),
  });

  const update = <K extends keyof RopaRecordInitial>(
    key: K,
    val: RopaRecordInitial[K],
  ) => setValues((p) => ({ ...p, [key]: val }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save.execute({
      id: values.id,
      role: values.role,
      status: values.status,
      activityName: values.activityName,
      controllerName: values.controllerName,
      jointControllerName: values.jointControllerName,
      representativeName: values.representativeName,
      dpoContact: values.dpoContact,
      purpose: values.purpose,
      legalBasis: (values.legalBasis as (typeof LEGAL_BASIS_OPTIONS)[number]) ?? null,
      legalBasisNote: values.legalBasisNote,
      dataSubjectCategories: values.dataSubjectCategories,
      dataCategories: values.dataCategories,
      specialCategories: values.specialCategories,
      specialCategoryBasis: values.specialCategoryBasis,
      recipientCategories: values.recipientCategories,
      processingCategories: values.processingCategories,
      transfersOutsideEea: values.transfersOutsideEea,
      transferDestinations: values.transferDestinations,
      transferMechanism: values.transferMechanism,
      transferSafeguards: values.transferSafeguards,
      retentionPeriod: values.retentionPeriod,
      technicalMeasures: values.technicalMeasures,
      organizationalMeasures: values.organizationalMeasures,
      notes: values.notes,
    });
  };

  const handleDelete = () => {
    if (!values.id) return;
    if (typeof window === 'undefined') return;
    if (!window.confirm(t('confirmDelete', { name: values.activityName }))) return;
    del.execute({ id: values.id });
  };

  const isEdit = Boolean(initial?.id);
  const busy = save.isExecuting || del.isExecuting;
  const isProcessor = values.role === 'PROCESSOR';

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
              <Label htmlFor="role">{t('fields.role')}</Label>
              <Select
                value={values.role}
                onValueChange={(v) => update('role', v as RopaRecordInitial['role'])}
              >
                <SelectTrigger id="role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map((r) => (
                    <SelectItem key={r} value={r}>
                      {t(`role.${r}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="status">{t('fields.status')}</Label>
              <Select
                value={values.status}
                onValueChange={(v) => update('status', v as RopaRecordInitial['status'])}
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

          <div>
            <Label htmlFor="activityName">{t('fields.activityName')}</Label>
            <Input
              id="activityName"
              value={values.activityName}
              onChange={(e) => update('activityName', e.target.value)}
              placeholder={t('fields.activityNamePlaceholder')}
              required
            />
          </div>

          {/* Responsible parties — Art. 30(1)(a) / 30(2)(a) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="controllerName">
                {isProcessor ? t('fields.controllerNameProcessor') : t('fields.controllerName')}
              </Label>
              <Input
                id="controllerName"
                value={values.controllerName ?? ''}
                onChange={(e) => update('controllerName', e.target.value || null)}
              />
            </div>
            <div>
              <Label htmlFor="jointControllerName">{t('fields.jointControllerName')}</Label>
              <Input
                id="jointControllerName"
                value={values.jointControllerName ?? ''}
                onChange={(e) => update('jointControllerName', e.target.value || null)}
              />
            </div>
            <div>
              <Label htmlFor="representativeName">{t('fields.representativeName')}</Label>
              <Input
                id="representativeName"
                value={values.representativeName ?? ''}
                onChange={(e) => update('representativeName', e.target.value || null)}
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

          {/* Purpose — Art. 30(1)(b) */}
          <div>
            <Label htmlFor="purpose">{t('fields.purpose')}</Label>
            <Textarea
              id="purpose"
              rows={2}
              value={values.purpose ?? ''}
              onChange={(e) => update('purpose', e.target.value || null)}
            />
          </div>

          {/* Legal basis — Art. 6 (good practice) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="legalBasis">{t('fields.legalBasis')}</Label>
              <Select
                value={values.legalBasis ?? '__none__'}
                onValueChange={(v) => update('legalBasis', v === '__none__' ? null : v)}
              >
                <SelectTrigger id="legalBasis">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">{t('legalBasis.unspecified')}</SelectItem>
                  {LEGAL_BASIS_OPTIONS.map((b) => (
                    <SelectItem key={b} value={b}>
                      {t(`legalBasis.${b}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="legalBasisNote">{t('fields.legalBasisNote')}</Label>
              <Input
                id="legalBasisNote"
                value={values.legalBasisNote ?? ''}
                onChange={(e) => update('legalBasisNote', e.target.value || null)}
              />
            </div>
          </div>

          {/* Data subjects + data categories — Art. 30(1)(c) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="dataSubjectCategories">{t('fields.dataSubjectCategories')}</Label>
              <Input
                id="dataSubjectCategories"
                value={toCsv(values.dataSubjectCategories)}
                onChange={(e) => update('dataSubjectCategories', fromCsv(e.target.value))}
                placeholder={t('fields.commaHint')}
              />
            </div>
            <div>
              <Label htmlFor="dataCategories">{t('fields.dataCategories')}</Label>
              <Input
                id="dataCategories"
                value={toCsv(values.dataCategories)}
                onChange={(e) => update('dataCategories', fromCsv(e.target.value))}
                placeholder={t('fields.commaHint')}
              />
            </div>
          </div>

          {/* Special categories — Art. 9 */}
          <div className="rounded-md border border-warning/30 bg-warning/10 p-3 space-y-2">
            <label className="flex items-start gap-2">
              <Checkbox
                checked={values.specialCategories}
                onCheckedChange={(c) => update('specialCategories', c === true)}
                className="mt-1"
              />
              <div className="flex-1">
                <p className="font-medium">{t('fields.specialCategories')}</p>
                <p className="text-xs text-muted-foreground">{t('fields.specialCategoriesHint')}</p>
              </div>
            </label>
            {values.specialCategories && (
              <div>
                <Label htmlFor="specialCategoryBasis">{t('fields.specialCategoryBasis')}</Label>
                <Input
                  id="specialCategoryBasis"
                  value={values.specialCategoryBasis ?? ''}
                  onChange={(e) => update('specialCategoryBasis', e.target.value || null)}
                />
              </div>
            )}
          </div>

          {/* Recipients — Art. 30(1)(d) */}
          <div>
            <Label htmlFor="recipientCategories">{t('fields.recipientCategories')}</Label>
            <Input
              id="recipientCategories"
              value={toCsv(values.recipientCategories)}
              onChange={(e) => update('recipientCategories', fromCsv(e.target.value))}
              placeholder={t('fields.commaHint')}
            />
          </div>

          {/* Categories of processing — Art. 30(2)(b), processor records */}
          {isProcessor && (
            <div>
              <Label htmlFor="processingCategories">{t('fields.processingCategories')}</Label>
              <Input
                id="processingCategories"
                value={toCsv(values.processingCategories)}
                onChange={(e) => update('processingCategories', fromCsv(e.target.value))}
                placeholder={t('fields.commaHint')}
              />
            </div>
          )}

          {/* Third-country transfers — Art. 30(1)(e) */}
          <div className="rounded-md border border-border p-3 space-y-2">
            <label className="flex items-start gap-2">
              <Checkbox
                checked={values.transfersOutsideEea}
                onCheckedChange={(c) => update('transfersOutsideEea', c === true)}
                className="mt-1"
              />
              <div className="flex-1">
                <p className="font-medium">{t('fields.transfersOutsideEea')}</p>
                <p className="text-xs text-muted-foreground">{t('fields.transfersOutsideEeaHint')}</p>
              </div>
            </label>
            {values.transfersOutsideEea && (
              <div className="space-y-2">
                <div>
                  <Label htmlFor="transferDestinations">{t('fields.transferDestinations')}</Label>
                  <Input
                    id="transferDestinations"
                    value={toCsv(values.transferDestinations)}
                    onChange={(e) => update('transferDestinations', fromCsv(e.target.value))}
                    placeholder={t('fields.commaHint')}
                  />
                </div>
                <div>
                  <Label htmlFor="transferMechanism">{t('fields.transferMechanism')}</Label>
                  <Input
                    id="transferMechanism"
                    value={values.transferMechanism ?? ''}
                    onChange={(e) => update('transferMechanism', e.target.value || null)}
                    placeholder={t('fields.transferMechanismPlaceholder')}
                  />
                </div>
                <div>
                  <Label htmlFor="transferSafeguards">{t('fields.transferSafeguards')}</Label>
                  <Textarea
                    id="transferSafeguards"
                    rows={2}
                    value={values.transferSafeguards ?? ''}
                    onChange={(e) => update('transferSafeguards', e.target.value || null)}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Retention — Art. 30(1)(f) */}
          <div>
            <Label htmlFor="retentionPeriod">{t('fields.retentionPeriod')}</Label>
            <Input
              id="retentionPeriod"
              value={values.retentionPeriod ?? ''}
              onChange={(e) => update('retentionPeriod', e.target.value || null)}
              placeholder={t('fields.retentionPeriodPlaceholder')}
            />
          </div>

          {/* TOMs — Art. 30(1)(g) / 32(1) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="technicalMeasures">{t('fields.technicalMeasures')}</Label>
              <Input
                id="technicalMeasures"
                value={toCsv(values.technicalMeasures)}
                onChange={(e) => update('technicalMeasures', fromCsv(e.target.value))}
                placeholder={t('fields.commaHint')}
              />
            </div>
            <div>
              <Label htmlFor="organizationalMeasures">{t('fields.organizationalMeasures')}</Label>
              <Input
                id="organizationalMeasures"
                value={toCsv(values.organizationalMeasures)}
                onChange={(e) => update('organizationalMeasures', fromCsv(e.target.value))}
                placeholder={t('fields.commaHint')}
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
