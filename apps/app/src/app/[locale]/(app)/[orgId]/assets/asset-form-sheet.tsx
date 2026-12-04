'use client';

import { saveAssetAction } from '@/actions/assets/save-asset';
import { Button } from '@matproof/ui/button';
import { Input } from '@matproof/ui/input';
import { Checkbox } from '@matproof/ui/checkbox';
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
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

type AssetType =
  | 'BUSINESS_PROCESS'
  | 'APPLICATION'
  | 'IT_SYSTEM'
  | 'INFORMATION'
  | 'ROOM'
  | 'PERSONNEL'
  | 'COMMUNICATION'
  | 'OTHER';

type SchutzbedarfLevel = 'normal' | 'hoch' | 'sehr_hoch';
type SchutzbedarfDerivation = 'maximum' | 'verteilung' | 'kumulation' | 'keine';

export type AssetFormInitialValues = {
  id?: string;
  code: string;
  name: string;
  description?: string | null;
  type: string;
  parentId?: string | null;
  informationDomainId?: string | null;
  confidentialityRating?: SchutzbedarfLevel;
  integrityRating?: SchutzbedarfLevel;
  availabilityRating?: SchutzbedarfLevel;
  confidentialityJustification?: string | null;
  integrityJustification?: string | null;
  availabilityJustification?: string | null;
  confidentialityDerivation?: SchutzbedarfDerivation;
  integrityDerivation?: SchutzbedarfDerivation;
  availabilityDerivation?: SchutzbedarfDerivation;
  // DORA Art. 6(8), 11(1), 16
  isCriticalOrImportantFunction?: boolean;
  recoveryTimeObjectiveMinutes?: number | null;
  recoveryPointObjectiveMinutes?: number | null;
  cifJustification?: string | null;
};

interface InformationDomainOption {
  id: string;
  code: string;
  name: string;
}

interface AssetFormSheetProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  informationDomains: InformationDomainOption[];
  initial: AssetFormInitialValues | null; // null = create mode
}

const ASSET_TYPES: AssetType[] = [
  'BUSINESS_PROCESS',
  'APPLICATION',
  'IT_SYSTEM',
  'INFORMATION',
  'ROOM',
  'PERSONNEL',
  'COMMUNICATION',
  'OTHER',
];

const RATINGS: SchutzbedarfLevel[] = ['normal', 'hoch', 'sehr_hoch'];
const DERIVATIONS: SchutzbedarfDerivation[] = ['keine', 'maximum', 'verteilung', 'kumulation'];

const emptyValues: AssetFormInitialValues = {
  code: '',
  name: '',
  type: 'BUSINESS_PROCESS',
  confidentialityRating: 'normal',
  integrityRating: 'normal',
  availabilityRating: 'normal',
  confidentialityDerivation: 'keine',
  integrityDerivation: 'keine',
  availabilityDerivation: 'keine',
};

export function AssetFormSheet({
  isOpen,
  onOpenChange,
  informationDomains,
  initial,
}: AssetFormSheetProps) {
  const t = useTranslations('securityHub.assets.form');
  const tType = useTranslations('securityHub.assets.types');
  const tRating = useTranslations('securityHub.assets.ratings');
  const tDerivation = useTranslations('securityHub.assets.derivations');

  const [values, setValues] = useState<AssetFormInitialValues>(initial ?? emptyValues);

  useEffect(() => {
    if (isOpen) {
      setValues(initial ?? emptyValues);
    }
  }, [isOpen, initial]);

  const save = useAction(saveAssetAction, {
    onSuccess: ({ data }) => {
      if (data?.action === 'created') toast.success(t('createSuccess'));
      else toast.success(t('updateSuccess'));
      onOpenChange(false);
    },
    onError: () => {
      toast.error(t('saveError'));
    },
  });

  const update = <K extends keyof AssetFormInitialValues>(key: K, val: AssetFormInitialValues[K]) =>
    setValues((prev) => ({ ...prev, [key]: val }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save.execute({
      id: values.id,
      code: values.code,
      name: values.name,
      description: values.description ?? null,
      type: values.type as AssetType,
      parentId: values.parentId ?? null,
      informationDomainId: values.informationDomainId ?? null,
      confidentialityRating: values.confidentialityRating ?? 'normal',
      integrityRating: values.integrityRating ?? 'normal',
      availabilityRating: values.availabilityRating ?? 'normal',
      confidentialityJustification: values.confidentialityJustification ?? null,
      integrityJustification: values.integrityJustification ?? null,
      availabilityJustification: values.availabilityJustification ?? null,
      confidentialityDerivation: values.confidentialityDerivation ?? 'keine',
      integrityDerivation: values.integrityDerivation ?? 'keine',
      availabilityDerivation: values.availabilityDerivation ?? 'keine',
      isCriticalOrImportantFunction: values.isCriticalOrImportantFunction ?? false,
      recoveryTimeObjectiveMinutes: values.recoveryTimeObjectiveMinutes ?? null,
      recoveryPointObjectiveMinutes: values.recoveryPointObjectiveMinutes ?? null,
      cifJustification: values.cifJustification ?? null,
    });
  };

  const isEdit = Boolean(initial?.id);

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>{isEdit ? t('editTitle') : t('createTitle')}</SheetTitle>
          <SheetDescription>{t('description')}</SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-6 overflow-y-auto pr-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="code">{t('fields.code')}</Label>
              <Input
                id="code"
                value={values.code}
                onChange={(e) => update('code', e.target.value)}
                placeholder="GP001"
                required
              />
            </div>
            <div>
              <Label htmlFor="type">{t('fields.type')}</Label>
              <Select value={values.type} onValueChange={(v) => update('type', v)}>
                <SelectTrigger id="type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ASSET_TYPES.map((tt) => (
                    <SelectItem key={tt} value={tt}>
                      {tType(tt)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="name">{t('fields.name')}</Label>
            <Input
              id="name"
              value={values.name}
              onChange={(e) => update('name', e.target.value)}
              placeholder="Produktion"
              required
            />
          </div>

          <div>
            <Label htmlFor="description">{t('fields.description')}</Label>
            <Textarea
              id="description"
              value={values.description ?? ''}
              onChange={(e) => update('description', e.target.value)}
              rows={3}
            />
          </div>

          {informationDomains.length > 0 && (
            <div>
              <Label htmlFor="domain">{t('fields.informationDomain')}</Label>
              <Select
                value={values.informationDomainId ?? '__none__'}
                onValueChange={(v) => update('informationDomainId', v === '__none__' ? null : v)}
              >
                <SelectTrigger id="domain">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">{t('noDomain')}</SelectItem>
                  {informationDomains.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.code} · {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Schutzbedarfsanalyse — V / I / V triple */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold">{t('schutzbedarfHeading')}</h3>

            <SchutzbedarfRow
              dimensionLabel={t('dimensions.confidentiality')}
              rating={values.confidentialityRating ?? 'normal'}
              onRatingChange={(v) => update('confidentialityRating', v)}
              derivation={values.confidentialityDerivation ?? 'keine'}
              onDerivationChange={(v) => update('confidentialityDerivation', v)}
              justification={values.confidentialityJustification ?? ''}
              onJustificationChange={(v) => update('confidentialityJustification', v)}
              tRating={tRating}
              tDerivation={tDerivation}
              justificationLabel={t('fields.justification')}
              ratingLabel={t('fields.rating')}
              derivationLabel={t('fields.derivation')}
            />

            <SchutzbedarfRow
              dimensionLabel={t('dimensions.integrity')}
              rating={values.integrityRating ?? 'normal'}
              onRatingChange={(v) => update('integrityRating', v)}
              derivation={values.integrityDerivation ?? 'keine'}
              onDerivationChange={(v) => update('integrityDerivation', v)}
              justification={values.integrityJustification ?? ''}
              onJustificationChange={(v) => update('integrityJustification', v)}
              tRating={tRating}
              tDerivation={tDerivation}
              justificationLabel={t('fields.justification')}
              ratingLabel={t('fields.rating')}
              derivationLabel={t('fields.derivation')}
            />

            <SchutzbedarfRow
              dimensionLabel={t('dimensions.availability')}
              rating={values.availabilityRating ?? 'normal'}
              onRatingChange={(v) => update('availabilityRating', v)}
              derivation={values.availabilityDerivation ?? 'keine'}
              onDerivationChange={(v) => update('availabilityDerivation', v)}
              justification={values.availabilityJustification ?? ''}
              onJustificationChange={(v) => update('availabilityJustification', v)}
              tRating={tRating}
              tDerivation={tDerivation}
              justificationLabel={t('fields.justification')}
              ratingLabel={t('fields.rating')}
              derivationLabel={t('fields.derivation')}
            />
          </div>

          {/* DORA Art. 6(8) / 11(1) / 16 — CIF flag + RTO/RPO */}
          <div className="space-y-3 rounded-md border border-warning/30 bg-warning/10 p-3">
            <div className="flex items-start gap-3">
              <Checkbox
                id="cif"
                checked={values.isCriticalOrImportantFunction ?? false}
                onCheckedChange={(checked) =>
                  update('isCriticalOrImportantFunction', checked === true)
                }
                className="mt-1"
              />
              <div className="flex-1">
                <Label htmlFor="cif" className="cursor-pointer font-semibold">
                  {t('cif.flagLabel')}
                </Label>
                <p className="mt-1 text-xs text-muted-foreground">{t('cif.flagHint')}</p>
              </div>
            </div>

            {values.isCriticalOrImportantFunction && (
              <div className="space-y-3 pl-7">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="rto">{t('cif.rtoLabel')}</Label>
                    <Input
                      id="rto"
                      type="number"
                      min={0}
                      placeholder="60"
                      value={values.recoveryTimeObjectiveMinutes ?? ''}
                      onChange={(e) =>
                        update(
                          'recoveryTimeObjectiveMinutes',
                          e.target.value === '' ? null : parseInt(e.target.value, 10),
                        )
                      }
                    />
                    <p className="mt-1 text-[10px] text-muted-foreground">{t('cif.rtoHint')}</p>
                  </div>
                  <div>
                    <Label htmlFor="rpo">{t('cif.rpoLabel')}</Label>
                    <Input
                      id="rpo"
                      type="number"
                      min={0}
                      placeholder="15"
                      value={values.recoveryPointObjectiveMinutes ?? ''}
                      onChange={(e) =>
                        update(
                          'recoveryPointObjectiveMinutes',
                          e.target.value === '' ? null : parseInt(e.target.value, 10),
                        )
                      }
                    />
                    <p className="mt-1 text-[10px] text-muted-foreground">{t('cif.rpoHint')}</p>
                  </div>
                </div>
                <div>
                  <Label htmlFor="cifJustification">{t('cif.justificationLabel')}</Label>
                  <Textarea
                    id="cifJustification"
                    value={values.cifJustification ?? ''}
                    onChange={(e) => update('cifJustification', e.target.value)}
                    rows={2}
                    placeholder={t('cif.justificationPlaceholder')}
                  />
                </div>
              </div>
            )}
          </div>

          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={save.isExecuting}
            >
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={save.isExecuting}>
              {save.isExecuting && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              {isEdit ? t('save') : t('create')}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function SchutzbedarfRow({
  dimensionLabel,
  rating,
  onRatingChange,
  derivation,
  onDerivationChange,
  justification,
  onJustificationChange,
  tRating,
  tDerivation,
  justificationLabel,
  ratingLabel,
  derivationLabel,
}: {
  dimensionLabel: string;
  rating: SchutzbedarfLevel;
  onRatingChange: (v: SchutzbedarfLevel) => void;
  derivation: SchutzbedarfDerivation;
  onDerivationChange: (v: SchutzbedarfDerivation) => void;
  justification: string;
  onJustificationChange: (v: string) => void;
  tRating: (key: string) => string;
  tDerivation: (key: string) => string;
  justificationLabel: string;
  ratingLabel: string;
  derivationLabel: string;
}) {
  return (
    <div className="space-y-2 rounded-md border border-border p-3">
      <h4 className="text-sm font-medium">{dimensionLabel}</h4>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <Label>{ratingLabel}</Label>
          <Select value={rating} onValueChange={(v) => onRatingChange(v as SchutzbedarfLevel)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RATINGS.map((r) => (
                <SelectItem key={r} value={r}>
                  {tRating(r)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>{derivationLabel}</Label>
          <Select
            value={derivation}
            onValueChange={(v) => onDerivationChange(v as SchutzbedarfDerivation)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DERIVATIONS.map((d) => (
                <SelectItem key={d} value={d}>
                  {tDerivation(d)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div>
        <Label>{justificationLabel}</Label>
        <Textarea
          value={justification}
          onChange={(e) => onJustificationChange(e.target.value)}
          rows={2}
        />
      </div>
    </div>
  );
}
