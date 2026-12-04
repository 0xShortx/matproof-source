'use client';

import { useState } from 'react';
import { Button } from '@matproof/ui';
import { Download, Loader2 } from 'lucide-react';
import { env } from '@/env.mjs';

interface Props {
  orgId: string;
  isOwner: boolean;
  variant: 'user' | 'organization';
}

/**
 * Client-side download trigger. Hits the API directly (cookie auth +
 * X-Organization-Id) and saves the response as a JSON file.
 *
 * We don't use the standard apiClient JSON helper because we want the raw
 * stream and the Content-Disposition filename from the server, not a parsed
 * object.
 */
export function DataExportButtons({ orgId, isOwner, variant }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setLoading(true);
    setError(null);
    try {
      const apiUrl = env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';
      const endpoint =
        variant === 'organization'
          ? `${apiUrl}/v1/data-export/organization`
          : `${apiUrl}/v1/data-export/user`;
      const res = await fetch(endpoint, {
        method: 'GET',
        credentials: 'include',
        headers: variant === 'organization' ? { 'X-Organization-Id': orgId } : {},
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`Export failed (HTTP ${res.status}): ${body.slice(0, 200)}`);
      }

      // Prefer the server-supplied filename from Content-Disposition.
      const disposition = res.headers.get('Content-Disposition') || '';
      const match = disposition.match(/filename="?([^"]+)"?/);
      const filename =
        match?.[1] ||
        (variant === 'organization'
          ? `matproof-organization-export-${Date.now()}.json`
          : `matproof-user-export-${Date.now()}.json`);

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      setError((e as Error).message || 'Download failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <Button onClick={download} disabled={loading || (variant === 'organization' && !isOwner)}>
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Preparing export…
          </>
        ) : (
          <>
            <Download className="mr-2 h-4 w-4" />
            {variant === 'organization' ? 'Download organization data (JSON)' : 'Download my data (JSON)'}
          </>
        )}
      </Button>
      {error && (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
