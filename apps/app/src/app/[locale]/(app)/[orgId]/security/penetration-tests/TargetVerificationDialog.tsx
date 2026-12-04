'use client';

import { Button } from '@matproof/ui';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@matproof/ui/dialog';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import { Badge } from '@matproof/ui/badge';
import { CheckCircle2, Copy, Loader2, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  useCreateTarget,
  useTargets,
  useVerifyTarget,
  type TargetAuthorizationWithInstructions,
} from './hooks/use-targets';

interface TargetVerificationDialogProps {
  orgId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TargetVerificationDialog({ orgId, open, onOpenChange }: TargetVerificationDialogProps) {
  const { targets, refresh } = useTargets(orgId);
  const createTarget = useCreateTarget(orgId);
  const verifyTarget = useVerifyTarget(orgId);

  const [domain, setDomain] = useState('');
  const [creating, setCreating] = useState(false);
  const [verifying, setVerifying] = useState<string | null>(null);
  const [activeAuth, setActiveAuth] = useState<TargetAuthorizationWithInstructions | null>(null);

  const handleCreate = async () => {
    const d = domain.trim().toLowerCase();
    if (!d) return;
    setCreating(true);
    try {
      const result = await createTarget(d);
      setActiveAuth(result);
      toast.success(`Verification ready for ${d}`);
    } catch (err) {
      toast.error(`Failed: ${String(err)}`);
    } finally {
      setCreating(false);
    }
  };

  const handleVerify = async (d: string) => {
    setVerifying(d);
    try {
      const r = await verifyTarget(d);
      if (r.verified) {
        toast.success(`${d} verified via ${r.method}`);
        setActiveAuth(null);
        await refresh();
      } else {
        toast.error(r.error ?? 'Verification token not found yet — check DNS / file and try again');
      }
    } catch (err) {
      toast.error(`Failed: ${String(err)}`);
    } finally {
      setVerifying(null);
    }
  };

  const copy = (s: string) => {
    navigator.clipboard.writeText(s).then(() => toast.success('Copied'));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="size-5" /> Authorize a target domain
          </DialogTitle>
          <DialogDescription>
            Before Sentinel can scan a domain, you must prove you control it.
            Choose either DNS TXT or HTTP file verification.
          </DialogDescription>
        </DialogHeader>

        {targets.length > 0 && !activeAuth && (
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">VERIFIED DOMAINS</Label>
            <div className="space-y-1">
              {targets.map((t) => (
                <div key={t.id} className="flex items-center justify-between rounded border px-3 py-2 text-sm">
                  <span className="font-mono">{t.domain}</span>
                  {t.verified ? (
                    <Badge variant="default" className="bg-primary hover:bg-primary/90">
                      <CheckCircle2 className="mr-1 size-3" /> Verified
                    </Badge>
                  ) : (
                    <Button size="sm" variant="outline" disabled={verifying === t.domain} onClick={() => handleVerify(t.domain)}>
                      {verifying === t.domain ? <Loader2 className="mr-1 size-3 animate-spin" /> : null}
                      Verify
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {!activeAuth && (
          <div className="space-y-2 pt-2">
            <Label htmlFor="domain-input">Add a new domain</Label>
            <div className="flex gap-2">
              <Input
                id="domain-input"
                placeholder="example.com"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
              />
              <Button onClick={handleCreate} disabled={creating || !domain.trim()}>
                {creating ? <Loader2 className="size-4 animate-spin" /> : 'Get instructions'}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Subdomains are auto-covered when you verify the parent domain.
            </p>
          </div>
        )}

        {activeAuth && (
          <div className="space-y-4 rounded border bg-muted/50 p-4">
            <div>
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">Option 1: DNS TXT record</Label>
              <div className="mt-1 space-y-1 text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Name:</span>
                  <code className="rounded bg-background px-2 py-0.5 text-xs">{activeAuth.instructions.dns_txt.record}</code>
                  <Button size="sm" variant="ghost" onClick={() => copy(activeAuth.instructions.dns_txt.record)}>
                    <Copy className="size-3" />
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Value:</span>
                  <code className="rounded bg-background px-2 py-0.5 text-xs">{activeAuth.verifyToken}</code>
                  <Button size="sm" variant="ghost" onClick={() => copy(activeAuth.verifyToken)}>
                    <Copy className="size-3" />
                  </Button>
                </div>
              </div>
            </div>

            <div>
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">Option 2: HTTP file</Label>
              <div className="mt-1 space-y-1 text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">URL:</span>
                  <code className="rounded bg-background px-2 py-0.5 text-xs break-all">{activeAuth.instructions.http_file.url}</code>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Body:</span>
                  <code className="rounded bg-background px-2 py-0.5 text-xs">{activeAuth.verifyToken}</code>
                </div>
              </div>
            </div>

            <div className="flex justify-between gap-2 pt-2">
              <Button variant="ghost" onClick={() => setActiveAuth(null)}>Back</Button>
              <Button
                onClick={() => handleVerify(activeAuth.domain)}
                disabled={verifying === activeAuth.domain}
              >
                {verifying === activeAuth.domain ? (
                  <><Loader2 className="mr-2 size-4 animate-spin" /> Checking…</>
                ) : (
                  'Verify now'
                )}
              </Button>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
