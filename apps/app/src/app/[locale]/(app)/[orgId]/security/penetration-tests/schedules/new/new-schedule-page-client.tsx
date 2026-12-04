'use client';

import { Button, PageHeader, PageLayout } from '@matproof/ui';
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
import { useRouter } from '@/i18n/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { useCreateSchedule } from '../../hooks/use-scan-schedules';
import type {
  CreateScheduleRequest,
  ScheduleCadence,
} from '@/lib/security/penetration-tests-client';
import {
  GreyboxAuthFields,
  buildGreyboxAuth,
  emptyGreyboxState,
  type GreyboxFormState,
} from '../../_components/greybox-auth-fields';

interface NewSchedulePageClientProps {
  orgId: string;
}

export function NewSchedulePageClient({ orgId }: NewSchedulePageClientProps) {
  const router = useRouter();
  const { createSchedule, isCreating } = useCreateSchedule(orgId);

  const [form, setForm] = useState<CreateScheduleRequest>({
    name: '',
    targetUrl: '',
    cadence: 'weekly',
    testMode: false,
  });
  const [gb, setGb] = useState<GreyboxFormState>(emptyGreyboxState);

  const backToSchedules = () =>
    router.push(`/${orgId}/security/penetration-tests/schedules`);

  const handleCreate = async (): Promise<void> => {
    if (!form.name.trim() || !form.targetUrl.trim()) {
      toast.error('Name and Target URL are required');
      return;
    }
    const built = buildGreyboxAuth(gb);
    if (!built.ok) {
      toast.error(built.error);
      return;
    }
    try {
      await createSchedule({
        ...form,
        authenticatedTestingConsent: built.consent || undefined,
        auth: built.auth,
      });
      toast.success('Schedule created');
      backToSchedules();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create schedule');
    }
  };

  return (
    <PageLayout>
      <PageHeader
        title="New continuous-testing schedule"
        actions={
          <Button variant="outline" onClick={backToSchedules}>
            Back to schedules
          </Button>
        }
      >
        Sentinel runs a full pentest (recon, infra, webapp, API + validation) on the
        selected cadence. Each run produces a normal scan report + SARIF export.
      </PageHeader>

      <form
        className="mx-auto w-full max-w-3xl space-y-8 pb-24"
        onSubmit={(e) => {
          e.preventDefault();
          void handleCreate();
        }}
      >
        {/* ─── Schedule ── */}
        <section className="rounded-lg border p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold">Schedule</h3>
            <p className="text-sm text-muted-foreground">What to scan and how often.</p>
          </div>
          <div>
            <Label htmlFor="sched-name">Name</Label>
            <Input
              id="sched-name"
              placeholder="Weekly production scan"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div>
            <Label htmlFor="sched-target">Target URL</Label>
            <Input
              id="sched-target"
              placeholder="https://app.example.com"
              value={form.targetUrl}
              onChange={(e) => setForm({ ...form, targetUrl: e.target.value })}
              required
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Must be a domain you have verified ownership of.
            </p>
          </div>
          <div>
            <Label htmlFor="sched-repo">Repository URL <span className="text-xs text-muted-foreground">(optional)</span></Label>
            <Input
              id="sched-repo"
              placeholder="https://github.com/org/repo"
              value={form.repoUrl ?? ''}
              onChange={(e) => setForm({ ...form, repoUrl: e.target.value || undefined })}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label>Cadence</Label>
              <Select
                value={form.cadence}
                onValueChange={(v) => setForm({ ...form, cadence: v as ScheduleCadence })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hourly">Hourly</SelectItem>
                  <SelectItem value="daily">Daily (06:00 UTC)</SelectItem>
                  <SelectItem value="weekly">Weekly (Monday 06:00 UTC)</SelectItem>
                  <SelectItem value="monthly">Monthly (1st, 06:00 UTC)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="sched-email">Notification email <span className="text-xs text-muted-foreground">(optional)</span></Label>
              <Input
                id="sched-email"
                type="email"
                placeholder="security@example.com"
                value={form.notificationEmail ?? ''}
                onChange={(e) => setForm({ ...form, notificationEmail: e.target.value || undefined })}
              />
            </div>
          </div>
        </section>

        {/* ─── Authenticated (grey-box) testing ── */}
        <section className="rounded-lg border p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold">Authenticated (grey-box) testing</h3>
            <p className="text-sm text-muted-foreground">
              Optional. Provide a login so Sentinel tests the post-login surface on every run.
            </p>
          </div>
          <GreyboxAuthFields value={gb} onChange={setGb} allowActiveMode={false} showAdvanced />
        </section>

        {/* ─── Action bar ── */}
        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" type="button" onClick={backToSchedules}>
            Cancel
          </Button>
          <Button type="submit" disabled={isCreating}>
            {isCreating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating...
              </>
            ) : (
              'Create schedule'
            )}
          </Button>
        </div>
      </form>
    </PageLayout>
  );
}
