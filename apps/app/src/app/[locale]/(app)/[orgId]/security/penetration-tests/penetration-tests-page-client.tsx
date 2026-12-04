'use client';

import { Badge } from '@matproof/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@matproof/ui/table';
import { AlertCircle, Loader2, Trash2 } from 'lucide-react';
import { useLocale } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { formatReportDate, isReportInProgress, statusLabel, statusVariant } from './lib';
import {
  useDeletePenetrationTest,
  usePenetrationTests,
} from './hooks/use-penetration-tests';
import { UpgradeGate } from '@/components/upgrade-gate';
import { Button, PageHeader, PageLayout } from '@matproof/ui';
import { TargetVerificationDialog } from './TargetVerificationDialog';

interface PenetrationTestsPageClientProps {
  orgId: string;
}


export function PenetrationTestsPageClient({ orgId }: PenetrationTestsPageClientProps) {
  const router = useRouter();
  const locale = useLocale();

  const [showVerifyDialog, setShowVerifyDialog] = useState(false);

  const { reports, isLoading, activeReports, completedReports } =
    usePenetrationTests(orgId);
  const { deleteReport, isDeleting } = useDeletePenetrationTest(orgId);

  const handleDelete = async (reportId: string, target: string): Promise<void> => {
    if (!window.confirm(`Permanently delete the scan of ${target}? This removes the report, findings, and SARIF export.`)) return;
    try {
      await deleteReport(reportId);
      toast.success('Scan deleted');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  };


  return (
    <PageLayout fillHeight>
      <PageHeader
        title="Penetration Tests"
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => router.push(`/${orgId}/security/penetration-tests/schedules`)}
            >
              Schedules
            </Button>
            <Button variant="outline" onClick={() => setShowVerifyDialog(true)}>
              Authorize Domain
            </Button>
            <UpgradeGate reason="Running penetration tests requires an active subscription.">
              <Button onClick={() => router.push(`/${orgId}/security/penetration-tests/new`)}>
                Create Report
              </Button>
            </UpgradeGate>
          </div>
        }
      >
        AI-orchestrated penetration tests powered by Matproof Sentinel.{' '}
        <a
          href={`/${locale}/${orgId}/settings/billing`}
          className="text-primary underline text-sm"
        >
          Manage subscription
        </a>
      </PageHeader>

      <TargetVerificationDialog
        orgId={orgId}
        open={showVerifyDialog}
        onOpenChange={setShowVerifyDialog}
      />


      <Card>
        <CardHeader>
          <CardTitle>Your reports ({reports.length})</CardTitle>
          <CardDescription>
            {activeReports.length > 0
              ? `${activeReports.length} report${activeReports.length === 1 ? '' : 's'} in progress`
              : completedReports.length > 0
                ? `${completedReports.length} completed report${completedReports.length === 1 ? '' : 's'}`
                : 'No reports yet'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : reports.length === 0 ? (
            <div className="rounded-lg border-2 border-dashed p-12 text-center">
              <AlertCircle className="text-muted-foreground mx-auto mb-4 h-8 w-8" />
              <p className="text-lg font-medium text-foreground">No reports yet</p>
              <p className="text-muted-foreground text-sm">
                Create your first penetration test to get started.
              </p>
              <div className="mt-4">
                <UpgradeGate reason="Running penetration tests requires an active subscription.">
                  <Button onClick={() => router.push(`/${orgId}/security/penetration-tests/new`)}>
                    Create your first report
                  </Button>
                </UpgradeGate>
              </div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Target</TableHead>
                  <TableHead>Repository</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead>Last update</TableHead>
                  <TableHead className="w-[300px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reports.map((report) => (
                  <TableRow key={report.id}>
                    <TableCell className="font-mono text-xs break-all">
                      <span className="flex flex-wrap items-center gap-1.5">
                        {report.targetUrl}
                        {report.runKind === 'scenario' && (
                          <Badge
                            variant="outline"
                            className="border-primary/30 bg-primary/10 font-sans text-[10px] text-primary"
                          >
                            Scenario
                          </Badge>
                        )}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-xs break-all">{report.repoUrl || '-'}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant[report.status]}>{statusLabel[report.status]}</Badge>
                    </TableCell>
                    <TableCell>
                      {report.progress ? (
                        <span className="text-sm text-muted-foreground">
                          {`In progress${typeof report.progress.completedAgents === 'number' && typeof report.progress.totalAgents === 'number' ? ` (${report.progress.completedAgents}/${report.progress.totalAgents})` : ''}`}
                        </span>
                      ) : isReportInProgress(report.status) ? (
                        <span className="text-sm text-muted-foreground">In queue</span>
                      ) : report.status === 'failed' ? (
                        <span className="text-sm text-destructive">
                          {report.failedReason ?? report.error ?? 'Run failed'}
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>{formatReportDate(report.updatedAt)}</TableCell>
                    <TableCell className="space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => router.push(`/${orgId}/security/penetration-tests/${report.id}`)}
                      >
                        View output
                      </Button>
                      {(report.status === 'failed' || report.status === 'cancelled') && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            router.push(
                              `/${orgId}/security/penetration-tests/new?target=${encodeURIComponent(report.targetUrl)}${report.repoUrl ? `&repo=${encodeURIComponent(report.repoUrl)}` : ''}`,
                            )
                          }
                        >
                          Re-run
                        </Button>
                      )}
                      {report.status === 'completed' ? (
                        <span className="text-sm text-muted-foreground">Ready</span>
                      ) : isReportInProgress(report.status) ? (
                        <span className="text-sm text-muted-foreground">Running</span>
                      ) : null}
                      {!isReportInProgress(report.status) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isDeleting}
                          onClick={() => void handleDelete(report.id, report.targetUrl)}
                          title="Delete scan + findings + report"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </TableCell>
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
