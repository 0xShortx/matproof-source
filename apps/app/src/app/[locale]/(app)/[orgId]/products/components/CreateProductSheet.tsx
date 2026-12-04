'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

export function CreateProductSheet({ orgId }: { orgId: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const t = useTranslations('products');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    const fd = new FormData(e.currentTarget);
    const data = {
      name: fd.get('name') as string,
      description: (fd.get('description') as string) || undefined,
      version: (fd.get('version') as string) || undefined,
      craClass: (fd.get('craClass') as string) || 'default_class',
      securityContactEmail: (fd.get('securityContactEmail') as string) || undefined,
      supportPeriodYears: fd.get('supportPeriodYears') ? Number(fd.get('supportPeriodYears')) : undefined,
    };
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333'}/v1/products`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Organization-Id': orgId },
        body: JSON.stringify(data), credentials: 'include',
      });
      if (res.ok) { setIsOpen(false); router.refresh(); }
    } catch (err) { console.error('Failed to create product:', err); }
    finally { setIsLoading(false); }
  };

  if (!isOpen) {
    return (
      <button onClick={() => setIsOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
        + {t('addProduct')}
      </button>
    );
  }

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/50" onClick={() => setIsOpen(false)} />
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-lg border-l bg-background shadow-xl">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b px-6 py-4">
            <h2 className="text-lg font-semibold">{t('addProduct')}</h2>
            <button onClick={() => setIsOpen(false)} className="text-muted-foreground hover:text-foreground">x</button>
          </div>
          <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-y-auto">
            <div className="flex-1 space-y-4 px-6 py-4">
              <div>
                <label className="mb-1 block text-sm font-medium">{t('name')} *</label>
                <input name="name" required placeholder={t('namePlaceholder')} className="w-full rounded-md border px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">{t('productDescription')}</label>
                <textarea name="description" rows={3} className="w-full rounded-md border px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">{t('version')}</label>
                <input name="version" placeholder="e.g. 2.1.0" className="w-full rounded-md border px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">{t('craClass')}</label>
                <select name="craClass" defaultValue="default_class" className="w-full rounded-md border px-3 py-2 text-sm">
                  <option value="default_class">Default</option>
                  <option value="class_i">Class I</option>
                  <option value="class_ii">Class II</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">{t('securityContact')}</label>
                <input name="securityContactEmail" type="email" placeholder="security@example.com" className="w-full rounded-md border px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">{t('supportPeriod')}</label>
                <input name="supportPeriodYears" type="number" defaultValue={5} min={1} className="w-full rounded-md border px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="border-t px-6 py-4">
              <button type="submit" disabled={isLoading} className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                {isLoading ? t('creating') : t('addProduct')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
