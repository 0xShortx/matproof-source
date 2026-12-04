'use client';

import { Button } from '@matproof/ui/button';
import { Badge } from '@matproof/ui/badge';
import { ShieldCheck, ShieldAlert, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { api } from '@/lib/api-client';

interface VerifyResult {
  ok: boolean;
  verified: number;
  brokenAtSeq?: string;
  reason?: string;
}

export function VerifyChainButton({ orgId }: { orgId: string }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);

  const run = async () => {
    setBusy(true);
    setResult(null);
    const res = await api.get<{ data: VerifyResult }>('/v1/audit-trail/verify', orgId);
    setBusy(false);
    if (res.data?.data) setResult(res.data.data);
  };

  return (
    <div className="flex items-center gap-3">
      {result &&
        (result.ok ? (
          <Badge variant="default" className="gap-1">
            <ShieldCheck className="h-3.5 w-3.5" />
            Integrity verified · {result.verified} entries
          </Badge>
        ) : (
          <Badge variant="destructive" className="gap-1">
            <ShieldAlert className="h-3.5 w-3.5" />
            Broken at #{result.brokenAtSeq} — {result.reason}
          </Badge>
        ))}
      <Button variant="outline" size="sm" onClick={run} disabled={busy}>
        {busy ? (
          <Loader2 className="mr-1 h-4 w-4 animate-spin" />
        ) : (
          <ShieldCheck className="mr-1 h-4 w-4" />
        )}
        Verify integrity
      </Button>
    </div>
  );
}
