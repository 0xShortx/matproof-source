'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button } from '@matproof/ui';

export interface SealedVersion {
  id: string;
  versionNumber: number;
  versionLabel: string | null;
  reason: string | null;
  contentHash: string;
  exportS3Key: string | null;
  sealedAt: string;
}

interface Props {
  orgId: string;
  aiSystemId: string;
  versions: SealedVersion[];
  canSeal: boolean;
}

/**
 * Sealed version history.
 *
 * The list is deliberately plain: a version is an immutable record, so there is
 * nothing to edit here. The only actions are sealing a new one and rendering an
 * existing one to PDF.
 */
export function SealedVersions({ orgId, aiSystemId, versions, canSeal }: Props) {
  const t = useTranslations('aiSystems.annexIv.versions');
  const router = useRouter();
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

  const [sealing, setSealing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [showSealForm, setShowSealForm] = useState(false);

  const seal = async (force = false) => {
    setSealing(true);
    setError(null);
    try {
      const res = await fetch(
        `${apiBase}/v1/ai-systems/${aiSystemId}/annex-iv/seal`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          body: JSON.stringify({ reason: reason || undefined, force }),
          credentials: 'include',
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.message ?? `HTTP ${res.status}`);
      }
      setReason('');
      setShowSealForm(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSealing(false);
    }
  };

  return (
    <section className="space-y-4 rounded-lg border p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-medium">{t('title')}</h2>
          <p className="text-xs text-muted-foreground">{t('description')}</p>
        </div>
        {canSeal && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowSealForm((v) => !v)}
          >
            {t('sealAction')}
          </Button>
        )}
      </div>

      {showSealForm && (
        <div className="space-y-2 rounded-md border bg-muted/30 p-3">
          <label className="block text-xs font-medium" htmlFor="seal-reason">
            {t('reasonLabel')}
          </label>
          <input
            id="seal-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t('reasonPlaceholder')}
            className="w-full rounded-md border bg-background px-3 py-1.5 text-sm"
          />
          <div className="flex items-center gap-2">
            <Button size="sm" disabled={sealing} onClick={() => seal(false)}>
              {sealing ? t('sealing') : t('confirmSeal')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowSealForm(false)}
            >
              {t('cancel')}
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      )}

      {versions.length === 0 ? (
        <p className="rounded-md border border-dashed p-6 text-center text-xs text-muted-foreground">
          {t('empty')}
        </p>
      ) : (
        <ul className="divide-y rounded-md border">
          {versions.map((v) => (
            <li
              key={v.id}
              className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">v{v.versionNumber}</span>
                  {v.versionLabel && (
                    <span className="rounded-full border bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      {v.versionLabel}
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {new Date(v.sealedAt).toLocaleString()}
                  </span>
                </div>
                {v.reason && (
                  <p className="text-xs text-muted-foreground">{v.reason}</p>
                )}
                <p
                  className="truncate font-mono text-[10px] text-muted-foreground"
                  title={v.contentHash}
                >
                  {t('hashLabel')}: {v.contentHash.slice(0, 32)}…
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {/* Always a direct download: the endpoint renders on the fly if
                    needed, so the user never has to "generate" then "fetch". */}
                <a
                  href={`${apiBase}/v1/ai-systems/${aiSystemId}/annex-iv/versions/${v.versionNumber}/pdf`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-medium hover:underline"
                >
                  {t('downloadPdf')}
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
