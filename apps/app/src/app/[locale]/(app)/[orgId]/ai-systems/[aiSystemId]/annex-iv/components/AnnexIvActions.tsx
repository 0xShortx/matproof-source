'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@matproof/ui';

/**
 * Top-of-page action row for the Annex IV wizard.
 *
 * - Sync dropdown calls POST /annex-iv/sync for HF / MLflow / GitHub.
 *   MLflow + GitHub need extra config (server URL, token) which we
 *   prompt for inline. The sync call is non-destructive by default;
 *   "Force" toggles it to overwrite.
 * - Export AI BOM hits GET /ai-bom and downloads the JSON-LD response.
 */

interface Props {
  orgId: string;
  aiSystemId: string;
  locked: boolean;
}

type Provider = 'huggingface' | 'mlflow' | 'github';

export function AnnexIvActions({ orgId, aiSystemId, locked }: Props) {
  const t = useTranslations('aiSystems.annexIv.actions');
  const router = useRouter();
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

  const [syncDialog, setSyncDialog] = useState<Provider | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const runSync = async (params: {
    source: Provider;
    entityId: string;
    force: boolean;
    serverUrl?: string;
    bearerToken?: string;
    githubToken?: string;
  }) => {
    setSyncing(true);
    setSyncError(null);
    try {
      const res = await fetch(
        `${apiBase}/v1/ai-systems/${aiSystemId}/annex-iv/sync`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          body: JSON.stringify(params),
          credentials: 'include',
        },
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message || `HTTP ${res.status}`);
      }
      setSyncDialog(null);
      router.refresh();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : t('syncFailed'));
    } finally {
      setSyncing(false);
    }
  };

  const exportAiBom = async () => {
    setExporting(true);
    try {
      const res = await fetch(
        `${apiBase}/v1/ai-systems/${aiSystemId}/ai-bom`,
        {
          headers: { 'X-Organization-Id': orgId },
          credentials: 'include',
        },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bom = await res.json();
      const blob = new Blob([JSON.stringify(bom, null, 2)], {
        type: 'application/ld+json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ai-bom-${aiSystemId}.jsonld`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      // Surface in the most lightweight way — toolbar errors aren't worth
      // a dialog.
      console.error('Export AI BOM failed', err);
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {!locked && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="sm">
                {t('sync.button')}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setSyncDialog('huggingface')}>
                {t('sync.huggingface')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setSyncDialog('mlflow')}>
                {t('sync.mlflow')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setSyncDialog('github')}>
                {t('sync.github')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void exportAiBom()}
          loading={exporting}
          disabled={exporting}
        >
          {exporting ? t('exportAiBom.exporting') : t('exportAiBom.button')}
        </Button>
      </div>

      {syncDialog && (
        <SyncDialog
          provider={syncDialog}
          onCancel={() => setSyncDialog(null)}
          onSubmit={runSync}
          syncing={syncing}
          error={syncError}
        />
      )}
    </>
  );
}

interface SyncDialogProps {
  provider: Provider;
  onCancel: () => void;
  onSubmit: (params: {
    source: Provider;
    entityId: string;
    force: boolean;
    serverUrl?: string;
    bearerToken?: string;
    githubToken?: string;
  }) => void;
  syncing: boolean;
  error: string | null;
}

function SyncDialog({
  provider,
  onCancel,
  onSubmit,
  syncing,
  error,
}: SyncDialogProps) {
  const t = useTranslations('aiSystems.annexIv.actions.sync.dialog');

  const [entityId, setEntityId] = useState('');
  const [serverUrl, setServerUrl] = useState('');
  const [bearerToken, setBearerToken] = useState('');
  const [force, setForce] = useState(false);

  const entityPlaceholder =
    provider === 'huggingface'
      ? 'meta-llama/Llama-3-8B-Instruct'
      : provider === 'mlflow'
        ? 'my-registered-model'
        : 'anthropics/claude-code';

  const handleSubmit = () => {
    if (!entityId.trim()) return;
    const params: Parameters<typeof onSubmit>[0] = {
      source: provider,
      entityId: entityId.trim(),
      force,
    };
    if (provider === 'mlflow') {
      params.serverUrl = serverUrl.trim() || undefined;
      params.bearerToken = bearerToken.trim() || undefined;
    } else if (provider === 'github') {
      params.githubToken = bearerToken.trim() || undefined;
    }
    onSubmit(params);
  };

  return (
    // Inline dialog (no AlertDialog — we need free-form input). Simple
    // backdrop + centered card.
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="w-full max-w-md rounded-lg border bg-background p-6 shadow-lg">
        <h2 className="text-base font-semibold">
          {t('title', { provider })}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {t('description')}
        </p>

        <div className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="entityId"
              className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              {t('entityIdLabel', { provider })}
            </label>
            <input
              id="entityId"
              type="text"
              value={entityId}
              onChange={(e) => setEntityId(e.target.value)}
              placeholder={entityPlaceholder}
              className="mt-1 flex h-9 w-full rounded-sm border border-input bg-background px-3 py-2 text-sm"
              autoFocus
            />
          </div>

          {provider === 'mlflow' && (
            <div>
              <label
                htmlFor="serverUrl"
                className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                {t('serverUrlLabel')}
              </label>
              <input
                id="serverUrl"
                type="url"
                value={serverUrl}
                onChange={(e) => setServerUrl(e.target.value)}
                placeholder="https://mlflow.example.com"
                className="mt-1 flex h-9 w-full rounded-sm border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
          )}

          {(provider === 'mlflow' || provider === 'github') && (
            <div>
              <label
                htmlFor="bearerToken"
                className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                {provider === 'github' ? t('githubTokenLabel') : t('bearerTokenLabel')}
              </label>
              <input
                id="bearerToken"
                type="password"
                value={bearerToken}
                onChange={(e) => setBearerToken(e.target.value)}
                placeholder={provider === 'github' ? 'ghp_…' : '…'}
                className="mt-1 flex h-9 w-full rounded-sm border border-input bg-background px-3 py-2 text-sm"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                {t('tokenOptional')}
              </p>
            </div>
          )}

          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={force}
              onChange={(e) => setForce(e.target.checked)}
              className="h-4 w-4 rounded border"
            />
            <span>{t('forceLabel')}</span>
          </label>
        </div>

        {error && (
          <p
            role="alert"
            aria-live="polite"
            className="mt-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCancel}
            disabled={syncing}
          >
            {t('cancel')}
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={handleSubmit}
            loading={syncing}
            disabled={syncing || !entityId.trim()}
          >
            {syncing ? t('syncing') : t('runSync')}
          </Button>
        </div>
      </div>
    </div>
  );
}
