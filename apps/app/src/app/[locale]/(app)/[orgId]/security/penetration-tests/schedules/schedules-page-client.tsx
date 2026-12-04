'use client';

import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@matproof/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@matproof/ui/table';
import { ArrowLeft, CalendarClock, Loader2, Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  useDeleteSchedule,
  useScanSchedules,
  useUpdateSchedule,
} from '../hooks/use-scan-schedules';
import type { ScheduleCadence } from '@/lib/security/penetration-tests-client';

interface SchedulesPageClientProps {
  orgId: string;
}

const cadenceLabel: Record<ScheduleCadence, string> = {
  hourly: 'Every hour',
  daily: 'Daily · 06:00 UTC',
  weekly: 'Weekly · Mondays 06:00 UTC',
  monthly: 'Monthly · 1st · 06:00 UTC',
};

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export function SchedulesPageClient({ orgId }: SchedulesPageClientProps) {
  const router = useRouter();
  const { schedules, isLoading, mutate } = useScanSchedules(orgId);
  const { updateSchedule } = useUpdateSchedule(orgId);
  const { deleteSchedule } = useDeleteSchedule(orgId);

  const handleToggle = async (id: string, enabled: boolean): Promise<void> => {
    try {
      await updateSchedule(id, { enabled });
      toast.success(enabled ? 'Schedule enabled' : 'Schedule paused');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleDelete = async (id: string): Promise<void> => {
    if (!window.confirm('Delete this schedule? Existing scans are kept; the schedule just stops firing new ones.')) return;
    try {
      await deleteSchedule(id);
      toast.success('Schedule deleted');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleReconfirm = async (id: string): Promise<void> => {
    try {
      await updateSchedule(id, { authenticatedTestingConsent: true });
      toast.success('Authenticated-testing consent re-confirmed');
      void mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Re-confirm failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          onClick={() => router.push(`/${orgId}/security/penetration-tests`)}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to tests
        </Button>
        <Button
          onClick={() =>
            router.push(`/${orgId}/security/penetration-tests/schedules/new`)
          }
        >
          <Plus className="mr-2 h-4 w-4" />
          New schedule
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5" />
            Continuous testing
          </CardTitle>
          <CardDescription>
            Recurring pen-tests that fire on a cadence. Each run produces a normal scan report + SARIF export.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex min-h-[180px] items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : schedules.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No schedules yet. Create one to run continuous tests against a target.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Target</TableHead>
                  <TableHead>Cadence</TableHead>
                  <TableHead>Next run</TableHead>
                  <TableHead>Last run</TableHead>
                  <TableHead>Runs</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {schedules.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell className="break-all text-xs">{s.targetUrl}</TableCell>
                    <TableCell>{cadenceLabel[s.cadence]}</TableCell>
                    <TableCell>{formatDate(s.nextRunAt)}</TableCell>
                    <TableCell>{formatDate(s.lastRunAt)}</TableCell>
                    <TableCell>{s.runCount}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge variant={s.enabled ? 'default' : 'secondary'}>
                          {s.enabled ? 'Enabled' : 'Paused'}
                        </Badge>
                        {s.authenticatedTestingConsent ? (
                          <Badge variant="outline">Authenticated</Badge>
                        ) : null}
                        {s.consentExpired ? (
                          <Badge variant="destructive">Consent expired</Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="flex justify-end gap-2">
                      {s.consentExpired ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleReconfirm(s.id)}
                        >
                          Re-confirm
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleToggle(s.id, !s.enabled)}
                      >
                        {s.enabled ? 'Pause' : 'Resume'}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleDelete(s.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
