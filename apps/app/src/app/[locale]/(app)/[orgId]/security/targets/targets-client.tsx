'use client';

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  PageHeader,
  PageLayout,
} from '@matproof/ui';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  useCreateTarget,
  useTargets,
  useVerifyTarget,
  type TargetAuthorizationWithInstructions,
} from '../penetration-tests/hooks/use-targets';

export function TargetsClient({ orgId }: { orgId: string }) {
  const { targets, isLoading, refresh } = useTargets(orgId);
  const createTarget = useCreateTarget(orgId);
  const verifyTarget = useVerifyTarget(orgId);
  const [domain, setDomain] = useState('');
  const [instr, setInstr] = useState<TargetAuthorizationWithInstructions | null>(null);
  const [busy, setBusy] = useState(false);

  const onAdd = async () => {
    const d = domain.trim();
    if (!d) return;
    setBusy(true);
    try {
      const r = await createTarget(d);
      setInstr(r);
      setDomain('');
      toast.success('Target added — verify ownership below.');
    } catch {
      toast.error('Could not add target.');
    } finally {
      setBusy(false);
    }
  };

  const onVerify = async (d: string) => {
    setBusy(true);
    try {
      const r = await verifyTarget(d);
      if (r.verified) {
        toast.success(`Ownership verified for ${d}.`);
        setInstr(null);
      } else {
        toast.error(r.error ?? 'Not verified yet — check the DNS record / file is live.');
      }
      refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageLayout>
      <PageHeader
        title="Targets"
        description="Domains you've authorized for testing. Ownership must be verified before any scan or scenario runs against a target."
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add a target</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-2">
          <Input
            placeholder="example.com"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && onAdd()}
          />
          <Button onClick={onAdd} disabled={busy || !domain.trim()}>
            Add
          </Button>
        </CardContent>
      </Card>

      {instr && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Verify {instr.domain}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p className="text-muted-foreground">Add ONE of these, then click Verify:</p>
            <div className="rounded-md border bg-muted/30 p-3 font-mono text-xs leading-relaxed">
              <div>
                <span className="font-semibold">DNS TXT</span> —{' '}
                {instr.instructions.dns_txt.record} = {instr.instructions.dns_txt.value}
              </div>
              <div className="mt-2">
                <span className="font-semibold">or HTTP file</span> —{' '}
                {instr.instructions.http_file.url}
              </div>
            </div>
            <Button size="sm" onClick={() => onVerify(instr.domain)} disabled={busy}>
              Verify ownership
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col gap-2">
        {isLoading && <p className="text-sm text-muted-foreground">Loading targets…</p>}
        {targets.map((t) => (
          <Card key={t.id}>
            <CardContent className="flex items-center justify-between py-3">
              <span className="font-medium">{t.domain}</span>
              {t.verified ? (
                <Badge variant="secondary">Verified</Badge>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onVerify(t.domain)}
                  disabled={busy}
                >
                  Verify
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
        {!isLoading && targets.length === 0 && (
          <p className="text-sm text-muted-foreground">No targets yet — add one above to get started.</p>
        )}
      </div>
    </PageLayout>
  );
}
