'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

export function CreateSecurityUpdateSheet({
  productId,
  orgId,
}: {
  productId: string;
  orgId: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [version, setVersion] = useState('');
  const [releaseDate, setReleaseDate] = useState(
    new Date().toISOString().split('T')[0],
  );
  const [description, setDescription] = useState('');
  const [cveIds, setCveIds] = useState('');
  const [isEmergency, setIsEmergency] = useState(false);
  const router = useRouter();
  const t = useTranslations('products');

  const handleSubmit = async () => {
    if (!version || !releaseDate) return;
    setIsLoading(true);

    try {
      const body: any = {
        version,
        releaseDate,
        isEmergency,
      };
      if (description) body.description = description;
      if (cveIds.trim()) {
        body.cveIds = cveIds
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      }

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333'}/v1/products/${productId}/security-updates`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          body: JSON.stringify(body),
          credentials: 'include',
        },
      );

      if (res.ok) {
        setIsOpen(false);
        setVersion('');
        setDescription('');
        setCveIds('');
        setIsEmergency(false);
        router.refresh();
      }
    } catch (err) {
      console.error('Failed to create security update:', err);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
      >
        {t('addSecurityUpdate')}
      </button>
    );
  }

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/50"
        onClick={() => setIsOpen(false)}
      />
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-lg border-l bg-background shadow-xl">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b px-6 py-4">
            <h2 className="text-lg font-semibold">
              {t('addSecurityUpdate')}
            </h2>
            <button
              onClick={() => setIsOpen(false)}
              className="text-muted-foreground hover:text-foreground"
            >
              x
            </button>
          </div>
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
            <div>
              <label className="mb-1 block text-sm font-medium">
                {t('version')} *
              </label>
              <input
                type="text"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="e.g. 2.1.1"
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">
                {t('releaseDate')} *
              </label>
              <input
                type="date"
                value={releaseDate}
                onChange={(e) => setReleaseDate(e.target.value)}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">
                {t('description')}
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder={t('securityUpdateDescPlaceholder')}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">
                CVE IDs
              </label>
              <input
                type="text"
                value={cveIds}
                onChange={(e) => setCveIds(e.target.value)}
                placeholder="CVE-2026-1234, CVE-2026-5678"
                className="w-full rounded-md border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                {t('cveIdsSeparated')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isEmergency"
                checked={isEmergency}
                onChange={(e) => setIsEmergency(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300"
              />
              <label htmlFor="isEmergency" className="text-sm font-medium">
                {t('emergencyUpdate')}
              </label>
            </div>
          </div>
          <div className="border-t px-6 py-4">
            <button
              onClick={handleSubmit}
              disabled={!version || !releaseDate || isLoading}
              className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {isLoading ? t('creating') : t('createSecurityUpdate')}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
