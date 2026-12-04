'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button } from '@matproof/ui';

type Source = 'huggingface' | 'mlflow' | 'github';

export interface ConnectorConfig {
  id: string;
  source: Source;
  entityId: string;
  settings: { serverUrl?: string } | null;
  hasCredential: boolean;
  enabled: boolean;
  syncIntervalHours: number;
  lastSyncedAt: string | null;
  lastSyncStatus: 'success' | 'no_change' | 'failed' | null;
  lastSyncError: string | null;
  consecutiveFailures: number;
  nextSyncAt: string | null;
}

const SOURCES: Source[] = ['huggingface', 'mlflow', 'github'];

/**
 * Connector configuration for unattended syncing.
 *
 * The credential field is never populated from the server — it cannot be, since
 * the API never returns it. Leaving it blank keeps whatever is stored; that is
 * stated in the form rather than left for the user to discover.
 */
export function ConnectorSettings({
  orgId,
  aiSystemId,
  configs,
}: {
  orgId: string;
  aiSystemId: string;
  configs: ConnectorConfig[];
}) {
  const t = useTranslations('aiSystems.annexIv.connectors');
  const router = useRouter();
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

  const [editing, setEditing] = useState<Source | null>(null);
  const [entityId, setEntityId] = useState('');
  const [serverUrl, setServerUrl] = useState('');
  const [credential, setCredential] = useState('');
  const [interval, setInterval] = useState(168);
  const [busy, setBusy] = useState(false);
  const [syncingNow, setSyncingNow] = useState<Source | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = (source: Source) => {
    const existing = configs.find((c) => c.source === source);
    setEditing(source);
    setEntityId(existing?.entityId ?? '');
    setServerUrl(existing?.settings?.serverUrl ?? '');
    setCredential('');
    setInterval(existing?.syncIntervalHours ?? 168);
    setError(null);
  };

  const save = async () => {
    if (!editing) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `${apiBase}/v1/ai-systems/${aiSystemId}/annex-iv/connector-configs`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          body: JSON.stringify({
            source: editing,
            entityId,
            syncIntervalHours: interval,
            ...(editing === 'mlflow' ? { serverUrl } : {}),
            // Omitted entirely when blank — that is what preserves the stored
            // secret. Sending an empty string would clear it.
            ...(credential ? { credential } : {}),
          }),
          credentials: 'include',
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.message ?? `HTTP ${res.status}`);
      setEditing(null);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const syncNow = async (source: Source) => {
    setSyncingNow(source);
    setError(null);
    try {
      const res = await fetch(
        `${apiBase}/v1/ai-systems/${aiSystemId}/annex-iv/connector-configs/${source}/sync`,
        {
          method: 'POST',
          headers: { 'X-Organization-Id': orgId },
          credentials: 'include',
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.message ?? `HTTP ${res.status}`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSyncingNow(null);
    }
  };

  const remove = async (source: Source) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `${apiBase}/v1/ai-systems/${aiSystemId}/annex-iv/connector-configs/${source}`,
        {
          method: 'DELETE',
          headers: { 'X-Organization-Id': orgId },
          credentials: 'include',
        },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-3 rounded-lg border p-4">
      <div>
        <h2 className="text-sm font-medium">{t('title')}</h2>
        <p className="text-xs text-muted-foreground">{t('description')}</p>
      </div>

      {error && (
        <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      )}

      <ul className="divide-y rounded-md border">
        {SOURCES.map((source) => {
          const config = configs.find((c) => c.source === source);
          const failing = (config?.consecutiveFailures ?? 0) > 0;

          return (
            <li key={source} className="space-y-2 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium">{t(`source.${source}`)}</span>
                    {config && (
                      <span className="font-mono text-xs text-muted-foreground">
                        {config.entityId}
                      </span>
                    )}
                    {config?.hasCredential && (
                      <span className="rounded-full border bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                        {t('credentialStored')}
                      </span>
                    )}
                  </div>
                  {config && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {config.lastSyncedAt
                        ? t('lastSynced', {
                            date: new Date(config.lastSyncedAt).toLocaleString(),
                            status: t(`status.${config.lastSyncStatus ?? 'never'}`),
                          })
                        : t('neverSynced')}
                      {' · '}
                      {t('every', { hours: config.syncIntervalHours })}
                    </p>
                  )}
                  {failing && config?.lastSyncError && (
                    <p className="mt-1 rounded border border-destructive/30 bg-destructive/5 px-2 py-1 text-[11px] text-destructive">
                      {t('failing', { count: config.consecutiveFailures })}:{' '}
                      {config.lastSyncError}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {config && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={syncingNow === source}
                      onClick={() => syncNow(source)}
                    >
                      {syncingNow === source ? t('syncing') : t('syncNow')}
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => open(source)}>
                    {config ? t('edit') : t('configure')}
                  </Button>
                  {config && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => remove(source)}
                    >
                      {t('remove')}
                    </Button>
                  )}
                </div>
              </div>

              {editing === source && (
                <div className="space-y-2 rounded-md border bg-muted/30 p-3">
                  <Field
                    label={t('entityIdLabel')}
                    hint={t(`entityIdHint.${source}`)}
                    value={entityId}
                    onChange={setEntityId}
                  />
                  {source === 'mlflow' && (
                    <Field
                      label={t('serverUrlLabel')}
                      value={serverUrl}
                      onChange={setServerUrl}
                    />
                  )}
                  {source !== 'huggingface' && (
                    <Field
                      label={t('credentialLabel')}
                      hint={
                        config?.hasCredential
                          ? t('credentialHintStored')
                          : t('credentialHintNew')
                      }
                      value={credential}
                      onChange={setCredential}
                      type="password"
                    />
                  )}
                  <Field
                    label={t('intervalLabel')}
                    value={String(interval)}
                    onChange={(v) => setInterval(Number(v) || 168)}
                    type="number"
                  />
                  <div className="flex items-center gap-2">
                    <Button size="sm" disabled={busy || !entityId} onClick={save}>
                      {busy ? t('saving') : t('save')}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setEditing(null)}>
                      {t('cancel')}
                    </Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Field({
  label,
  hint,
  value,
  onChange,
  type = 'text',
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-medium">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border bg-background px-3 py-1.5 text-sm"
      />
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}
