'use client';

import {
  deleteInformationDomainAction,
  saveInformationDomainAction,
} from '@/actions/information-domains/save-information-domain';
import { Button } from '@matproof/ui/button';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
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

export type InformationDomainInitial = {
  id?: string;
  code: string;
  name: string;
  description: string | null;
  assetCount?: number;
};

interface Props {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  initial: InformationDomainInitial | null;
}

const emptyValues: InformationDomainInitial = {
  code: '',
  name: '',
  description: null,
};

export function InformationDomainFormSheet({ isOpen, onOpenChange, initial }: Props) {
  const t = useTranslations('securityHub.informationDomains.form');
  const [values, setValues] = useState<InformationDomainInitial>(initial ?? emptyValues);

  useEffect(() => {
    if (isOpen) setValues(initial ?? emptyValues);
  }, [isOpen, initial]);

  const save = useAction(saveInformationDomainAction, {
    onSuccess: ({ data }) => {
      toast.success(data?.action === 'created' ? t('createSuccess') : t('updateSuccess'));
      onOpenChange(false);
    },
    onError: () => {
      toast.error(t('saveError'));
    },
  });

  const del = useAction(deleteInformationDomainAction, {
    onSuccess: () => {
      toast.success(t('deleteSuccess'));
      onOpenChange(false);
    },
    onError: () => {
      toast.error(t('deleteError'));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save.execute({
      id: values.id,
      code: values.code,
      name: values.name,
      description: values.description ?? null,
    });
  };

  const handleDelete = () => {
    if (!values.id) return;
    if (typeof window === 'undefined') return;
    if (!window.confirm(t('confirmDelete', { code: values.code, count: values.assetCount ?? 0 }))) {
      return;
    }
    del.execute({ id: values.id });
  };

  const isEdit = Boolean(initial?.id);
  const busy = save.isExecuting || del.isExecuting;

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{isEdit ? t('editTitle') : t('createTitle')}</SheetTitle>
          <SheetDescription>{t('description')}</SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-4 overflow-y-auto pr-1">
          <div>
            <Label htmlFor="code">{t('fields.code')}</Label>
            <Input
              id="code"
              value={values.code}
              onChange={(e) => setValues((p) => ({ ...p, code: e.target.value }))}
              placeholder="IV-01"
              required
            />
          </div>
          <div>
            <Label htmlFor="name">{t('fields.name')}</Label>
            <Input
              id="name"
              value={values.name}
              onChange={(e) => setValues((p) => ({ ...p, name: e.target.value }))}
              placeholder="Kerngeschäft"
              required
            />
          </div>
          <div>
            <Label htmlFor="description">{t('fields.description')}</Label>
            <Textarea
              id="description"
              value={values.description ?? ''}
              onChange={(e) => setValues((p) => ({ ...p, description: e.target.value }))}
              rows={4}
            />
          </div>

          <SheetFooter className="flex-row justify-between gap-2 sm:justify-between">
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
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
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
