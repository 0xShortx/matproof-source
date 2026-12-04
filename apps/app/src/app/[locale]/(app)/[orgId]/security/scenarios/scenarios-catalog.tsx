'use client';

import { api } from '@/lib/api-client';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@matproof/ui/card';
import { Checkbox } from '@matproof/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@matproof/ui/dialog';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@matproof/ui/select';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { useTargets } from '../penetration-tests/hooks/use-targets';

export interface Scenario {
  id: string;
  name: string;
  threatActor: string;
  objective: string;
  attackTactics: string[];
  attackTechniques: string[];
  tier: string | null;
  description: string | null;
  estDurationMin: number | null;
}

const SUPPORT_EMAIL = 'support@matproof.com';
const CONTACT_MAILTO = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Enable Threat-Led Scenario Testing')}&body=${encodeURIComponent("Hi — we'd like to enable Threat-Led Scenario Testing for our workspace.")}`;

export function ScenariosCatalog({
  scenarios,
  entitled,
}: {
  scenarios: Scenario[];
  entitled: boolean;
}) {
  const [launching, setLaunching] = useState<Scenario | null>(null);

  return (
    <>
      {!entitled && (
        <div className="mb-4 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
          <span className="font-medium">Threat-Led Scenario Testing is a premium add-on.</span>{' '}
          <span className="text-muted-foreground">
            Browse the catalog below; launching a kill-chain requires enabling the add-on.{' '}
          </span>
          <a href={CONTACT_MAILTO} className="font-medium text-primary underline">
            Contact us to enable
          </a>
          <span className="text-muted-foreground"> — or email {SUPPORT_EMAIL}.</span>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {scenarios.map((s) => (
          <Card key={s.id} className="flex flex-col">
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-base leading-snug">{s.name}</CardTitle>
                {s.tier && (
                  <Badge variant="secondary" className="shrink-0 capitalize">
                    {s.tier.replace(/_/g, ' ')}
                  </Badge>
                )}
              </div>
              <CardDescription>{s.threatActor}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-3">
              <p className="text-sm text-muted-foreground">{s.objective}</p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
                <span>{s.attackTactics.length} ATT&CK tactics</span>
                <span>·</span>
                <span>{s.attackTechniques.length} techniques</span>
                {s.estDurationMin ? (
                  <>
                    <span>·</span>
                    <span>~{s.estDurationMin} min</span>
                  </>
                ) : null}
              </div>
              <Button
                size="sm"
                variant="outline"
                className="mt-auto"
                onClick={() =>
                  entitled
                    ? setLaunching(s)
                    : toast.info('Threat-Led Scenario Testing is a premium add-on.', {
                        description: `Email ${SUPPORT_EMAIL} to enable it for your workspace.`,
                        action: {
                          label: 'Contact us',
                          onClick: () => { window.location.href = CONTACT_MAILTO; },
                        },
                      })
                }
              >
                {entitled ? 'Run scenario' : 'Unlock to run'}
              </Button>
            </CardContent>
          </Card>
        ))}
        {scenarios.length === 0 && (
          <p className="text-sm text-muted-foreground">No scenarios available yet.</p>
        )}
      </div>

      <ScenarioLaunchDialog scenario={launching} onClose={() => setLaunching(null)} />
    </>
  );
}

function ScenarioLaunchDialog({
  scenario,
  onClose,
}: {
  scenario: Scenario | null;
  onClose: () => void;
}) {
  const params = useParams();
  const router = useRouter();
  const orgId = String(params.orgId ?? '');
  const locale = String(params.locale ?? 'en');

  const { targets, isLoading: targetsLoading } = useTargets(orgId);
  const verified = useMemo(() => targets.filter((t) => t.verified), [targets]);

  const [targetUrl, setTargetUrl] = useState('');
  const [testMode, setTestMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function launch() {
    if (!scenario) return;
    const trimmed = targetUrl.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      toast.error('Enter a target URL starting with http(s)://');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post<{ id?: string }>(
        `/v1/security-penetration-tests/scenarios/${encodeURIComponent(scenario.id)}/run`,
        { targetUrl: trimmed, testMode },
        orgId,
      );
      if (res.status < 200 || res.status >= 300 || !res.data?.id) {
        throw new Error(res.error ?? `Request failed with status ${res.status}`);
      }
      toast.success(`Scenario "${scenario.name}" launched.`);
      onClose();
      router.push(
        `/${locale}/${orgId}/security/penetration-tests/${encodeURIComponent(res.data.id)}`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not launch scenario.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={!!scenario} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Run scenario{scenario ? `: ${scenario.name}` : ''}</DialogTitle>
          <DialogDescription>
            {scenario?.threatActor} — walks {scenario?.attackTechniques.length ?? 0} ATT&CK
            techniques across {scenario?.attackTactics.length ?? 0} tactics. The target must be
            an ownership-verified domain.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {verified.length > 0 ? (
            <div className="space-y-2">
              <Label>Verified target</Label>
              <Select onValueChange={(v) => setTargetUrl(`https://${v}`)}>
                <SelectTrigger>
                  <SelectValue placeholder="Pick a verified domain…" />
                </SelectTrigger>
                <SelectContent>
                  {verified.map((t) => (
                    <SelectItem key={t.id} value={t.domain}>
                      {t.domain}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No ownership-verified targets yet.{' '}
              <Link
                href={`/${locale}/${orgId}/security/targets`}
                className="text-primary underline"
              >
                Verify a domain first
              </Link>
              {targetsLoading ? ' (loading…)' : ''} — then enter its URL below.
            </p>
          )}

          <div className="space-y-2">
            <Label htmlFor="scenario-target">Target URL</Label>
            <Input
              id="scenario-target"
              placeholder="https://app.example.com"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Defaults to the verified domain — edit to add a port or path.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              id="scenario-test-mode"
              checked={testMode}
              onCheckedChange={(v) => setTestMode(v === true)}
            />
            <Label htmlFor="scenario-test-mode" className="text-sm font-normal">
              Test mode (quick run)
            </Label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={launch} disabled={submitting}>
            {submitting ? <Loader2 className="size-4 animate-spin" /> : 'Launch'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
