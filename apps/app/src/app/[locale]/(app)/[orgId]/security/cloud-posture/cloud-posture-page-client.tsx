'use client';

import { Badge } from '@matproof/ui/badge';
import { Button, PageHeader, PageLayout } from '@matproof/ui';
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
import { Cloud, Loader2 } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { toast } from 'sonner';

import {
  useCloudAccounts,
  useCloudPostureScans,
  useTriggerScan,
} from './hooks/use-cloud-posture';
import {
  formatScanDate,
  isScanInProgress,
  severityBadges,
  severityVariant,
  statusLabel,
  statusVariant,
} from './lib';

export function CloudPosturePageClient({ orgId }: { orgId: string }) {
  const router = useRouter();
  const { accounts, isLoading: accountsLoading } = useCloudAccounts(orgId);
  const { scans, isLoading: scansLoading } = useCloudPostureScans(orgId);
  const { trigger, isTriggering } = useTriggerScan(orgId);

  const accountLabel = (id: string): string => {
    const a = accounts.find((acc) => acc.id === id);
    if (!a) return id;
    return a.name ? `${a.name} (${a.accountId})` : a.accountId;
  };

  const handleScan = async (accountId: string): Promise<void> => {
    try {
      await trigger(accountId);
      toast.success('Scan started — findings will appear when it completes.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to start scan');
    }
  };

  return (
    <PageLayout fillHeight>
      <PageHeader
        title="Cloud Security Posture"
        actions={
          <Button onClick={() => router.push(`/${orgId}/security/cloud-posture/connect`)}>
            Connect account
          </Button>
        }
      >
        Continuous cloud compliance scanning powered by Prowler. Findings map to
        your frameworks and flow into the compliance register automatically.
      </PageHeader>

      {/* Connected accounts */}
      <Card>
        <CardHeader>
          <CardTitle>Connected accounts</CardTitle>
          <CardDescription>
            Cloud accounts scanned for misconfigurations against CIS, ISO 27001,
            SOC 2 and more.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {accountsLoading ? (
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading accounts…
            </div>
          ) : accounts.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <Cloud className="h-8 w-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                No cloud accounts connected yet.
              </p>
              <Button
                variant="outline"
                onClick={() =>
                  router.push(`/${orgId}/security/cloud-posture/connect`)
                }
              >
                Connect your first account
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Account</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead>Regions</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accounts.map((account) => (
                  <TableRow key={account.id}>
                    <TableCell className="font-medium">
                      {account.name ?? account.accountId}
                      {account.name && (
                        <span className="ml-2 text-xs text-muted-foreground">
                          {account.accountId}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="uppercase">{account.provider}</TableCell>
                    <TableCell>
                      {account.regions.length > 0
                        ? account.regions.join(', ')
                        : 'all'}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isTriggering === account.id}
                        onClick={() => handleScan(account.id)}
                      >
                        {isTriggering === account.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          'Scan now'
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Recent scans */}
      <Card>
        <CardHeader>
          <CardTitle>Recent scans</CardTitle>
          <CardDescription>Most recent posture scans for this organization.</CardDescription>
        </CardHeader>
        <CardContent>
          {scansLoading ? (
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading scans…
            </div>
          ) : scans.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No scans yet. Connect an account and run your first scan.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Account</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Findings</TableHead>
                  <TableHead>Started</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {scans.map((scan) => (
                  <TableRow
                    key={scan.id}
                    className="cursor-pointer"
                    onClick={() =>
                      router.push(`/${orgId}/security/cloud-posture/${scan.id}`)
                    }
                  >
                    <TableCell className="font-medium">
                      {accountLabel(scan.cloudAccountId)}
                    </TableCell>
                    <TableCell>
                      <span className="flex items-center gap-2">
                        {isScanInProgress(scan.status) && (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        )}
                        <Badge variant={statusVariant(scan.status)}>
                          {statusLabel(scan.status)}
                        </Badge>
                      </span>
                    </TableCell>
                    <TableCell>
                      {scan.status === 'success' ? (
                        <span className="flex flex-wrap gap-1">
                          {severityBadges(scan).length === 0 ? (
                            <span className="text-sm text-muted-foreground">
                              No issues
                            </span>
                          ) : (
                            severityBadges(scan).map(({ severity, count }) => (
                              <Badge key={severity} variant={severityVariant(severity)}>
                                {count} {severity}
                              </Badge>
                            ))
                          )}
                        </span>
                      ) : scan.status === 'failed' ? (
                        <span className="text-sm text-destructive">
                          {scan.errorMessage ?? 'Failed'}
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>{formatScanDate(scan.startedAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </PageLayout>
  );
}
