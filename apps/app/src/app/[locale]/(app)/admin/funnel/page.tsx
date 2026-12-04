'use client';

import { api } from '@/lib/api-client';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@matproof/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@matproof/ui/table';
import { Loader2, RefreshCw } from 'lucide-react';
import useSWR from 'swr';

type StepKey = 'websiteEmail' | 'account' | 'setup' | 'checkout' | 'card' | 'integration';

interface FunnelPeriod {
  key: string;
  label: string;
  since: string;
  steps: Array<{ key: StepKey; label: string; count: number; pctOfPrevious: number | null }>;
  websiteEmailsWithAccount: number;
  directSignups: number;
}

interface FunnelPerson {
  email: string;
  firstSeenAt: string;
  fromWebsite: boolean;
  orgName: string | null;
  reached: StepKey;
}

interface SignupFunnel {
  generatedAt: string;
  periods: FunnelPeriod[];
  recent: FunnelPerson[];
}

const STEP_LABEL: Record<StepKey, string> = {
  websiteEmail: 'Email entered',
  account: 'Account created',
  setup: 'Setup done',
  checkout: 'Checkout opened',
  card: 'Card added',
  integration: 'Integration connected',
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('de-DE', { timeZone: 'Europe/Berlin', dateStyle: 'short', timeStyle: 'short' });

export default function AdminFunnelPage() {
  const { data, error, isLoading, mutate } = useSWR<SignupFunnel>('admin-signup-funnel', async () => {
    const response = await api.get<SignupFunnel>('/v1/admin/customers/funnel');
    if (response.error) throw new Error(response.error);
    return response.data!;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Signup funnel</h2>
          <p className="text-sm text-muted-foreground">
            Self-serve steps from the database. Demo sandboxes and internal emails are excluded.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => mutate()} disabled={isLoading}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      </div>

      {isLoading && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading funnel…
        </div>
      )}
      {error && <p className="text-sm text-destructive">Could not load the funnel: {String(error.message ?? error)}</p>}

      {data && (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            {data.periods.map((period) => (
              <Card key={period.key}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">{period.label}</CardTitle>
                  <p className="text-xs text-muted-foreground">since {formatDate(period.since)}</p>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableBody>
                      {period.steps.map((step) => (
                        <TableRow key={step.key}>
                          <TableCell className="py-2">{step.label}</TableCell>
                          <TableCell className="py-2 text-right font-medium tabular-nums">{step.count}</TableCell>
                          <TableCell className="py-2 text-right text-muted-foreground tabular-nums">
                            {step.pctOfPrevious === null ? '' : `${step.pctOfPrevious}%`}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <p className="mt-3 text-xs text-muted-foreground">
                    {period.websiteEmailsWithAccount} website emails became accounts. {period.directSignups} accounts
                    signed up directly.
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Last {data.recent.length} signups</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>First seen</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Organization</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Reached</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recent.map((person) => (
                    <TableRow key={person.email}>
                      <TableCell className="whitespace-nowrap">{formatDate(person.firstSeenAt)}</TableCell>
                      <TableCell>{person.email}</TableCell>
                      <TableCell>{person.orgName ?? '—'}</TableCell>
                      <TableCell>{person.fromWebsite ? 'Website email' : 'Direct'}</TableCell>
                      <TableCell>
                        <Badge variant={person.reached === 'integration' ? 'default' : 'secondary'}>
                          {STEP_LABEL[person.reached]}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                  {data.recent.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground">
                        No signups yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
