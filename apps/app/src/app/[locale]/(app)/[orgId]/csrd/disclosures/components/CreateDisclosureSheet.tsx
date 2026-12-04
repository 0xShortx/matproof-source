'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api-client';

interface CreateDisclosureSheetProps {
  orgId: string;
}

const ESRS_STANDARDS = [
  'ESRS 2',
  'ESRS E1',
  'ESRS E2',
  'ESRS E3',
  'ESRS E4',
  'ESRS E5',
  'ESRS S1',
  'ESRS S2',
  'ESRS S3',
  'ESRS S4',
  'ESRS G1',
];

export function CreateDisclosureSheet({ orgId }: CreateDisclosureSheetProps) {
  const t = useTranslations('csrdOwn');
  const tc = useTranslations('common');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const data = {
      esrsStandard: formData.get('esrsStandard') as string,
      disclosureRef: formData.get('disclosureRef') as string,
      disclosureTitle: formData.get('title') as string,
      reportingYear: parseInt(formData.get('reportingYear') as string, 10),
    };

    try {
      const res = await api.post('/v1/csrd/own/disclosures', data, orgId);

      if (res.error || res.status >= 400) {
        toast.error(res.error ?? t('disclosures.createFailed'));
        return;
      }

      toast.success(t('disclosures.createSuccess'));
      setOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('disclosures.createFailed'));
    } finally {
      setLoading(false);
    }
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
      >
        {t('disclosures.create')}
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end">
      <div className="fixed inset-0 bg-black/50" onClick={() => setOpen(false)} />
      <div className="relative h-full w-full max-w-lg overflow-y-auto bg-background p-6 shadow-xl">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t('disclosures.create')}</h2>
          <button
            onClick={() => setOpen(false)}
            className="rounded-md p-1 hover:bg-muted"
          >
            x
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('disclosures.standard')}
            </label>
            <select
              name="esrsStandard"
              required
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            >
              {ESRS_STANDARDS.map((std) => (
                <option key={std} value={std}>
                  {std}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('disclosures.ref')}
            </label>
            <input
              name="disclosureRef"
              required
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder={t('disclosures.refPlaceholder')}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('disclosures.titleLabel')}
            </label>
            <input
              name="title"
              required
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder={t('disclosures.titlePlaceholder')}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('disclosures.reportingYear')}
            </label>
            <input
              name="reportingYear"
              type="number"
              required
              defaultValue={2025}
              min={2020}
              max={2030}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex-1 rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted"
            >
              {tc('cancel')}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {loading ? t('disclosures.creating') : t('disclosures.create')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
