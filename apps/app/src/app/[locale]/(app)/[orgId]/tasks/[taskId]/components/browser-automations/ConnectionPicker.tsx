'use client';

import { Badge } from '@matproof/ui/badge';
import { Label } from '@matproof/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@matproof/ui/select';
import { AlertTriangle, Globe, ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { BrowserConnection } from '../../hooks/useBrowserConnections';

const NONE = '__none__';

interface ConnectionPickerProps {
  connections: BrowserConnection[];
  value?: string | null;
  onChange: (profileId: string | null) => void;
  disabled?: boolean;
}

/**
 * Chooses which signed-in session an automation runs through.
 *
 * "No connection" is a first-class option, not an empty state: an automation
 * capturing a public page is a normal thing to want, and the run falls back to
 * the shared org browser for it.
 */
export function ConnectionPicker({
  connections,
  value,
  onChange,
  disabled,
}: ConnectionPickerProps) {
  const t = useTranslations('evidence');

  return (
    <div className="space-y-1.5">
      <Label htmlFor="connection">{t('connectionLabel')}</Label>
      <Select
        value={value ?? NONE}
        onValueChange={(v) => onChange(v === NONE ? null : v)}
        disabled={disabled}
      >
        <SelectTrigger id="connection">
          <SelectValue placeholder={t('connectionNone')} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>
            <span className="flex items-center gap-2">
              <Globe className="h-3.5 w-3.5 text-muted-foreground" />
              {t('connectionNone')}
            </span>
          </SelectItem>
          {connections.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              <span className="flex items-center gap-2">
                {c.status === 'verified' ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                )}
                <span>{c.displayName}</span>
                {c.loginIdentity ? (
                  <span className="text-xs text-muted-foreground">{c.loginIdentity}</span>
                ) : null}
                {c.status !== 'verified' ? (
                  <Badge variant="outline" className="text-[10px]">
                    {t(`connectionStatus.${c.status}`)}
                  </Badge>
                ) : null}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">
        {value ? t('connectionHelpBound') : t('connectionHelpNone')}
      </p>
    </div>
  );
}
