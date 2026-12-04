'use client';

import { api } from '@/lib/api-client';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@matproof/ui/sheet';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import { Switch } from '@matproof/ui/switch';
import { Loader2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

interface ModuleState {
  key: string;
  label: string;
  status: 'GA' | 'BETA' | 'SOON';
  enabled: boolean;
  source: 'manual' | 'stripe' | 'trial';
  managedByStripe: boolean;
  expiresAt: string | null;
  note: string | null;
}

type Edit = { expiry: string; reason: string };

interface BudgetState {
  capUsd: number;
  spentUsd: number;
  remainingUsd: number;
  scansThisMonth: number;
  currentMonth: string;
}

// Operator hint: what to bill when activating a billable add-on (sales-assisted
// model — see docs/add-on-billing-2026-06/MANUAL-BILLING-RUNBOOK.md). Keeps the
// admin from granting access without setting up the Stripe charge.
// Flat monthly tiers with included runs (manual phase — no per-run tracking,
// like the pentest plans). Per-run overage is a later automated-meter feature.
const PRICE_HINTS: Record<string, string> = {
  'threat-led-testing': '€149/mo · 3 runs (Growth €399/mo · 12 runs)',
  'cloud-posture': '€29 / extra cloud account / mo',
  'shadow-ai-discovery': '€79/mo flat',
  'confidential-inference': 'Included (tier feature)',
};

const statusVariant = (s: ModuleState['status']) =>
  s === 'GA' ? 'default' : s === 'BETA' ? 'secondary' : 'outline';

const sourceLabel = (m: ModuleState): string => {
  if (m.source === 'stripe') return 'Stripe subscription';
  if (m.source === 'trial')
    return m.expiresAt
      ? `Trial · expires ${new Date(m.expiresAt).toLocaleDateString()}`
      : 'Trial';
  return 'Manual grant';
};

const toDateInput = (iso: string | null): string =>
  iso ? new Date(iso).toISOString().slice(0, 10) : '';

export function ModulesDialog({
  customer,
  open,
  onOpenChange,
}: {
  customer: { id: string; name: string } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [modules, setModules] = useState<ModuleState[]>([]);
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [budget, setBudget] = useState<BudgetState | null>(null);
  const [budgetError, setBudgetError] = useState(false);
  const [capInput, setCapInput] = useState('');
  const [budgetBusy, setBudgetBusy] = useState(false);

  const applyModules = useCallback((mods: ModuleState[]) => {
    setModules(mods);
    setEdits(
      Object.fromEntries(
        mods.map((m) => [m.key, { expiry: toDateInput(m.expiresAt), reason: m.note ?? '' }]),
      ),
    );
  }, []);

  const load = useCallback(
    async (orgId: string) => {
      setIsLoading(true);
      try {
        const res = await api.get<ModuleState[]>(`/v1/admin/customers/${orgId}/modules`);
        applyModules(res.data ?? []);
      } finally {
        setIsLoading(false);
      }
    },
    [applyModules],
  );

  const loadBudget = useCallback(async (orgId: string) => {
    setBudget(null);
    setBudgetError(false);
    try {
      const res = await api.get<BudgetState>(`/v1/admin/customers/${orgId}/budget`);
      if (res.data) {
        setBudget(res.data);
        setCapInput(String(res.data.capUsd));
      } else {
        setBudgetError(true);
      }
    } catch {
      setBudgetError(true);
    }
  }, []);

  useEffect(() => {
    if (open && customer) {
      void load(customer.id);
      void loadBudget(customer.id);
    }
  }, [open, customer, load, loadBudget]);

  const saveBudget = async () => {
    if (!customer) return;
    const cap = Number(capInput);
    if (!Number.isFinite(cap) || cap < 0) {
      toast.error('Enter a valid monthly cap (USD)');
      return;
    }
    setBudgetBusy(true);
    try {
      const res = await api.patch<BudgetState>(`/v1/admin/customers/${customer.id}/budget`, { capUsd: cap });
      if (res.error) throw new Error(res.error);
      if (res.data) setBudget(res.data);
      toast.success(`Monthly cap set to $${cap}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to set budget');
    } finally {
      setBudgetBusy(false);
    }
  };

  const patch = async (
    mod: ModuleState,
    enabled: boolean,
    opts: { expiry?: string; reason?: string } = {},
  ) => {
    if (!customer) return;
    if (mod.managedByStripe && !enabled) {
      const ok = window.confirm(
        `${mod.label} is backed by a Stripe subscription for ${customer.name}. Revoke anyway? This does not cancel their Stripe billing.`,
      );
      if (!ok) return;
    }
    setBusyKey(mod.key);
    try {
      const res = await api.patch<ModuleState[]>(
        `/v1/admin/customers/${customer.id}/modules`,
        {
          moduleKey: mod.key,
          enabled,
          source: enabled ? (opts.expiry ? 'trial' : 'manual') : undefined,
          expiresAt: enabled && opts.expiry ? opts.expiry : null,
          note: enabled && opts.reason ? opts.reason : null,
        },
      );
      if (res.error) throw new Error(res.error);
      applyModules(res.data ?? []);
      toast.success(`${mod.label} updated`);
      // Sales-assisted reminder: granting access does NOT bill — nudge the
      // operator to set up the Stripe charge (except "included" modules).
      if (
        enabled &&
        !mod.managedByStripe &&
        PRICE_HINTS[mod.key] &&
        mod.key !== 'confidential-inference'
      ) {
        toast.message('Set up billing in Stripe', {
          description: `Add ${PRICE_HINTS[mod.key]} to ${customer.name}'s subscription — see the add-on billing runbook.`,
        });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update module');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Modules — {customer?.name}</SheetTitle>
          <SheetDescription>
            Toggle a module on/off, or grant a time-boxed trial. Stripe-backed
            modules are managed by their subscription.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-4 flex flex-1 flex-col gap-4 overflow-y-auto pr-1">

        {/* Manual-billing reminder — access ≠ billing in the sales-assisted model */}
        <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Billing is manual.</span> Enabling a
          module unlocks access but does <span className="font-medium">not</span> charge. To bill:
          in <span className="font-medium">Stripe → this customer</span>, add the module&apos;s
          price (shown per row) as a <span className="font-medium">subscription item</span> on their
          subscription. Disabling here doesn&apos;t cancel Stripe — remove the item there too.
        </div>

        {/* Usage & run limit — the Sentinel monthly budget cap hard-blocks runs when hit */}
        <div className="rounded-md border p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium">Usage &amp; run limit</span>
            {budget && <span className="text-xs text-muted-foreground">{budget.currentMonth}</span>}
          </div>
          {budgetError ? (
            <p className="mt-1 text-xs text-muted-foreground">Usage unavailable (engine not reachable).</p>
          ) : !budget ? (
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" /> Loading usage…
            </p>
          ) : (
            <>
              <div className="mt-1 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{budget.scansThisMonth}</span> run
                {budget.scansThisMonth === 1 ? '' : 's'} this month ·{' '}
                <span className="font-medium text-foreground">${budget.spentUsd.toFixed(2)}</span> of $
                {budget.capUsd.toFixed(0)} ·{' '}${budget.remainingUsd.toFixed(2)} left
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full ${
                    budget.capUsd > 0 && budget.spentUsd / budget.capUsd >= 0.9
                      ? 'bg-destructive'
                      : budget.capUsd > 0 && budget.spentUsd / budget.capUsd >= 0.7
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, budget.capUsd > 0 ? (budget.spentUsd / budget.capUsd) * 100 : 0)}%` }}
                />
              </div>
              <div className="mt-3 flex items-end gap-2">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs">Monthly cap (USD) — runs hard-block when hit</Label>
                  <Input type="number" min="0" value={capInput} onChange={(e) => setCapInput(e.target.value)} />
                </div>
                <Button size="sm" variant="outline" disabled={budgetBusy} onClick={saveBudget}>
                  {budgetBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Set cap'}
                </Button>
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                Suggested: Scenario Starter ~$30 · Growth ~$120 · Pentest Starter $100 · Growth $650.
              </p>
            </>
          )}
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading modules…
          </div>
        ) : (
          <div className="space-y-3">
            {modules.map((mod) => {
              const edit = edits[mod.key] ?? { expiry: '', reason: '' };
              const setEdit = (patchEdit: Partial<Edit>) =>
                setEdits((prev) => ({ ...prev, [mod.key]: { ...edit, ...patchEdit } }));
              return (
                <div key={mod.key} className="rounded-md border p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{mod.label}</span>
                        <Badge variant={statusVariant(mod.status)}>{mod.status}</Badge>
                      </div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {mod.enabled ? sourceLabel(mod) : 'Not enabled'}
                        {PRICE_HINTS[mod.key] && (
                          <span className="ml-2 text-muted-foreground/70">· {PRICE_HINTS[mod.key]}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {busyKey === mod.key && (
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      )}
                      <Switch
                        checked={mod.enabled}
                        disabled={busyKey === mod.key}
                        onCheckedChange={(checked) =>
                          patch(mod, checked, { expiry: edit.expiry, reason: edit.reason })
                        }
                      />
                    </div>
                  </div>

                  {/* Trial / grant controls — available whenever the module is on
                      (and not Stripe-managed), so a trial can be set or changed
                      without the off→on dance. */}
                  {mod.enabled && !mod.managedByStripe && (
                    <div className="mt-3 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <Label className="text-xs">Trial expiry (optional)</Label>
                          <Input
                            type="date"
                            value={edit.expiry}
                            onChange={(e) => setEdit({ expiry: e.target.value })}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Reason</Label>
                          <Input
                            placeholder="design partner"
                            value={edit.reason}
                            onChange={(e) => setEdit({ reason: e.target.value })}
                          />
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        disabled={busyKey === mod.key}
                        onClick={() =>
                          patch(mod, true, { expiry: edit.expiry, reason: edit.reason })
                        }
                      >
                        Save trial
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
