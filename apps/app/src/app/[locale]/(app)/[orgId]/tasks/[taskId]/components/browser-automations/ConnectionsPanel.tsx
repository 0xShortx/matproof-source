'use client';

import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import { Input } from '@matproof/ui/input';
import { AlertTriangle, Loader2, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { BrowserConnection } from '../../hooks/useBrowserConnections';

interface ConnectionsPanelProps {
  connections: BrowserConnection[];
  isStartingAuth: boolean;
  onConnect: (url: string) => void;
  onRemove: (id: string) => void;
}

/**
 * Lists the vendor connections an automation can run through, and lets another
 * be added.
 *
 * Adding has to live here rather than only in the empty state: connections are
 * per-vendor, so once the first one exists the customer still needs a way to
 * connect the second. Before this panel the URL input was reachable only while
 * no browser context existed at all, which capped the org at one vendor.
 */
export function ConnectionsPanel({
  connections,
  isStartingAuth,
  onConnect,
  onRemove,
}: ConnectionsPanelProps) {
  const t = useTranslations('evidence');
  const [url, setUrl] = useState('');

  return (
    <div className="rounded-lg border border-border bg-card overflow-hidden">
      <div className="px-5 py-4 border-b border-border">
        <h3 className="text-sm font-semibold text-foreground">{t('connectionsTitle')}</h3>
        <p className="text-xs text-muted-foreground">{t('connectionsSubtitle')}</p>
      </div>

      <div className="p-5 space-y-4">
        {connections.length > 0 ? (
          <ul className="divide-y divide-border rounded-md border border-border">
            {connections.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  {c.status === 'verified' ? (
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{c.displayName}</p>
                    {c.loginIdentity ? (
                      <p className="text-xs text-muted-foreground truncate">{c.loginIdentity}</p>
                    ) : null}
                    {/* Surfaced here because the alternative is discovering a
                        lapsed session from a failed scheduled run. */}
                    {c.status !== 'verified' && c.lastSignInDetail ? (
                      <p className="text-xs text-amber-700 truncate">{c.lastSignInDetail}</p>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {c.status !== 'verified' ? (
                    <Badge variant="outline" className="text-[10px]">
                      {t(`connectionStatus.${c.status}`)}
                    </Badge>
                  ) : null}
                  {c.status === 'needs_reauth' || c.status === 'blocked' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onConnect(`https://${c.hostname}`)}
                      disabled={isStartingAuth}
                    >
                      {t('reconnect')}
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onRemove(c.id)}
                    aria-label={t('removeConnection')}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">{t('connectionsEmpty')}</p>
        )}

        <div className="flex gap-2">
          <Input
            placeholder={t('connectionUrlPlaceholder')}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="flex-1"
          />
          <Button onClick={() => onConnect(url)} disabled={isStartingAuth || !url.trim()}>
            {isStartingAuth ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                {t('addConnection')}
              </>
            )}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">{t('tipUseServiceAccount')}</p>
      </div>
    </div>
  );
}
