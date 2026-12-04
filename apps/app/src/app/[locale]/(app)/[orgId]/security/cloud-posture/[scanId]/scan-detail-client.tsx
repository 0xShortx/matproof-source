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
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';

import { useCloudPostureScan } from '../hooks/use-cloud-posture';
import { formatScanDate, severityVariant, statusLabel, statusVariant } from '../lib';

// Frameworks Matproof supports — used to surface only relevant control chips
// (Prowler emits dozens per finding, most irrelevant to the customer).
const RELEVANT_FRAMEWORKS = /^(iso27001|iso42001|iso9001|soc2|gdpr|hipaa|pci|nis2|dora|nen)/i;

const SEVERITY_SORT: Record<string, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  informational: 4,
};

export function ScanDetailClient({ orgId, scanId }: { orgId: string; scanId: string }) {
  const router = useRouter();
  const { scan, isLoading } = useCloudPostureScan(orgId, scanId);

  const back = (): void => router.push(`/${orgId}/security/cloud-posture`);

  if (isLoading) {
    return (
      <PageLayout fillHeight>
        <div className="flex items-center gap-2 p-8 text-muted-foreground text-sm">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading scan…
        </div>
      </PageLayout>
    );
  }

  if (!scan) {
    return (
      <PageLayout fillHeight>
        <PageHeader title="Scan not found" />
        <Button variant="outline" onClick={back}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
      </PageLayout>
    );
  }

  const findings = [...(scan.findings ?? [])].sort(
    (a, b) => (SEVERITY_SORT[a.severity] ?? 9) - (SEVERITY_SORT[b.severity] ?? 9),
  );

  return (
    <PageLayout fillHeight>
      <PageHeader
        title="Cloud posture scan"
        actions={
          <Button variant="outline" onClick={back}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back
          </Button>
        }
      >
        Started {formatScanDate(scan.startedAt)} ·{' '}
        <Badge variant={statusVariant(scan.status)}>{statusLabel(scan.status)}</Badge>
      </PageHeader>

      {scan.status === 'failed' && (
        <Card>
          <CardContent className="py-4 text-sm text-destructive">
            {scan.errorMessage ?? 'Scan failed.'}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Findings</CardTitle>
          <CardDescription>
            {findings.length} open finding{findings.length === 1 ? '' : 's'} ·{' '}
            {scan.passedCount} checks passed
          </CardDescription>
        </CardHeader>
        <CardContent>
          {findings.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {scan.status === 'success'
                ? 'No failing checks — nice.'
                : 'No findings yet.'}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Severity</TableHead>
                  <TableHead>Check</TableHead>
                  <TableHead>Resource</TableHead>
                  <TableHead>Frameworks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {findings.map((f) => {
                  const chips = (f.frameworks ?? [])
                    .filter((m) => RELEVANT_FRAMEWORKS.test(m.name))
                    .slice(0, 4);
                  return (
                    <TableRow key={f.id}>
                      <TableCell>
                        <Badge variant={severityVariant(f.severity)}>{f.severity}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{f.title}</div>
                        <div className="text-xs text-muted-foreground">{f.checkId}</div>
                        {f.remediation && (
                          <div className="mt-1 max-w-md text-xs text-muted-foreground">
                            {f.remediation}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">{f.resourceType}</div>
                        <div className="max-w-[220px] truncate text-xs text-muted-foreground">
                          {f.resourceId}
                        </div>
                        {f.region && (
                          <div className="text-xs text-muted-foreground">{f.region}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {chips.length === 0 ? (
                            <span className="text-xs text-muted-foreground">—</span>
                          ) : (
                            chips.map((m, i) => (
                              <Badge key={`${m.name}-${m.control}-${i}`} variant="outline">
                                {m.name} {m.control}
                              </Badge>
                            ))
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </PageLayout>
  );
}
