'use client';

import { useScopeFindings } from '@/hooks/use-findings-api';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Stack,
} from '@matproof/ui';
import { Add } from '@matproof/ui/icons';
import { FindingScope } from '@db';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { CreatePeopleFindingSheet } from './CreatePeopleFindingSheet';

// Partial: only People-area scopes get a label here. The `security` scope
// (pentest-sourced findings) never surfaces in the People list, so it has
// no label — the lookup below is already guarded against undefined.
const SCOPE_LABEL_KEYS: Partial<Record<FindingScope, string>> = {
  [FindingScope.people]: 'scopePeople',
  [FindingScope.people_tasks]: 'scopePeopleTasks',
  [FindingScope.people_devices]: 'scopePeopleDevices',
  [FindingScope.people_chart]: 'scopePeopleChart',
};

const SEVERITY_VARIANT: Record<
  string,
  'destructive' | 'default' | 'secondary' | 'outline'
> = {
  critical: 'destructive',
  high: 'destructive',
  medium: 'default',
  low: 'secondary',
  informational: 'outline',
};

const STATUS_VARIANT: Record<
  string,
  'destructive' | 'default' | 'secondary' | 'outline'
> = {
  open: 'destructive',
  ready_for_review: 'default',
  needs_revision: 'default',
  closed: 'secondary',
};

export function PeopleFindingsList() {
  const t = useTranslations('peopleFindings');
  const [createOpen, setCreateOpen] = useState(false);

  // Fetch all 4 People-area scopes in parallel.
  const peopleQ = useScopeFindings(FindingScope.people);
  const tasksQ = useScopeFindings(FindingScope.people_tasks);
  const devicesQ = useScopeFindings(FindingScope.people_devices);
  const chartQ = useScopeFindings(FindingScope.people_chart);

  const findings = useMemo(() => {
    const all = [
      ...(peopleQ.data?.data ?? []),
      ...(tasksQ.data?.data ?? []),
      ...(devicesQ.data?.data ?? []),
      ...(chartQ.data?.data ?? []),
    ];
    // Sort: open first, then by createdAt desc
    return all.sort((a, b) => {
      if (a.status !== b.status) {
        if (a.status === 'open') return -1;
        if (b.status === 'open') return 1;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [peopleQ.data, tasksQ.data, devicesQ.data, chartQ.data]);

  const isLoading =
    peopleQ.isLoading || tasksQ.isLoading || devicesQ.isLoading || chartQ.isLoading;

  function handleSuccess() {
    void peopleQ.mutate();
    void tasksQ.mutate();
    void devicesQ.mutate();
    void chartQ.mutate();
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>
          {t('title')}
          <span className="ml-2 text-muted-foreground text-sm tabular-nums">
            {findings.length}
          </span>
        </CardTitle>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Add className="mr-2 h-4 w-4" />
          {t('createButton')}
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading && findings.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t('loading')}</p>
        ) : findings.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t('empty')}</p>
        ) : (
          <Stack gap="sm">
            {findings.map((finding) => {
              const scopeKey = finding.scope
                ? SCOPE_LABEL_KEYS[finding.scope as FindingScope]
                : null;
              return (
                <div
                  key={finding.id}
                  className="rounded-md border border-border bg-muted/20 px-4 py-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {scopeKey && (
                      <Badge variant="outline">{t(scopeKey)}</Badge>
                    )}
                    <Badge variant={SEVERITY_VARIANT[finding.severity] ?? 'default'}>
                      {finding.severity}
                    </Badge>
                    <Badge variant={STATUS_VARIANT[finding.status] ?? 'default'}>
                      {finding.status}
                    </Badge>
                    <span className="text-muted-foreground ml-auto text-xs">
                      {new Date(finding.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed">{finding.content}</p>
                  <p className="mt-1 text-muted-foreground text-xs">
                    {finding.createdBy?.user?.name ?? finding.createdBy?.user?.email ?? ''}
                  </p>
                </div>
              );
            })}
          </Stack>
        )}
      </CardContent>
      <CreatePeopleFindingSheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSuccess={handleSuccess}
      />
    </Card>
  );
}
