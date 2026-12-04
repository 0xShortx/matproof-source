'use client';

import { api } from '@/lib/api-client';
import { Badge } from '@matproof/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import {
  AlertCircle,
  ArrowLeft,
  ExternalLink,
  FileText,
  FileJson,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@matproof/ui';
import { toast } from 'sonner';
import { isReportInProgress, formatReportDate, statusLabel, statusVariant } from '../lib';
import {
  usePenetrationTest,
  usePenetrationTestProgress,
  useScanFindings,
} from '../hooks/use-penetration-tests';
import type {
  FindingStatus,
  PentestFinding,
  ValidationStatus,
} from '@/lib/security/penetration-tests-client';
import { ComplianceUpsellCard } from './compliance-upsell-card';

interface PenetrationTestPageClientProps {
  orgId: string;
  reportId: string;
  complianceOnboardingCompleted: boolean;
}

const parseResponseError = async (response: Response): Promise<string> => {
  const payload = await response.text().catch(() => '');
  if (!payload) {
    return `Request failed with status ${response.status}`;
  }

  try {
    const parsed = JSON.parse(payload) as { error?: string; message?: string };
    return parsed.error || parsed.message || payload;
  } catch {
    return payload;
  }
};

const toSafeExternalHttpUrl = (value: string): string | null => {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }

    return parsed.toString();
  } catch {
    return null;
  }
};

const SEVERITY_ORDER = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'] as const;
const AGENT_LABELS: Record<string, string> = {
  recon: 'Reconnaissance',
  infra: 'Infrastructure',
  webapp: 'Web Application',
  browser: 'Browser / DOM',
  api: 'API',
  'source-code': 'Source Code',
  'supply-chain': 'Supply Chain',
  cloud: 'Cloud',
  mobile: 'Mobile',
  validator: 'Validator',
  'auth-access': 'Authenticated Access',
};
const SEVERITY_BADGE: Record<string, 'destructive' | 'secondary' | 'outline' | 'default'> = {
  CRITICAL: 'destructive',
  HIGH: 'destructive',
  MEDIUM: 'default',
  LOW: 'outline',
  INFO: 'secondary',
};
const VALIDATION_META: Record<ValidationStatus, { label: string; color: string }> = {
  VALIDATED: { label: '✓ Exploit validated', color: 'bg-primary/10 text-primary border-primary/30' },
  UNVERIFIED: { label: '? Unverified', color: 'bg-muted text-muted-foreground border-border' },
  FALSE_POSITIVE: { label: '✗ False positive', color: 'bg-warning/10 text-warning-foreground border-warning/30' },
};
// Lifecycle status set by the customer or by a verification retest.
// CONFIRMED is the default state and renders no badge.
const FINDING_STATUS_META: Partial<Record<FindingStatus, { label: string; color: string }>> = {
  REMEDIATED: { label: '✓ Remediated — fix verified', color: 'bg-primary/10 text-primary border-primary/30' },
  RISK_ACCEPTED: { label: 'Risk accepted', color: 'bg-muted text-muted-foreground border-border' },
  FALSE_POSITIVE: { label: 'False positive', color: 'bg-muted text-muted-foreground border-border' },
};

function groupFindingsByAgent(findings: PentestFinding[]): Array<[string, PentestFinding[]]> {
  const groups = new Map<string, PentestFinding[]>();
  for (const f of findings) {
    const g = groups.get(f.agent) ?? [];
    g.push(f);
    groups.set(f.agent, g);
  }
  // Sort each group by severity (CRITICAL first)
  for (const [, arr] of groups) {
    arr.sort((a, b) =>
      SEVERITY_ORDER.indexOf(a.severity as typeof SEVERITY_ORDER[number]) -
      SEVERITY_ORDER.indexOf(b.severity as typeof SEVERITY_ORDER[number]),
    );
  }
  return [...groups.entries()];
}

export function PenetrationTestPageClient({
  orgId,
  reportId,
  complianceOnboardingCompleted,
}: PenetrationTestPageClientProps) {
  const router = useRouter();
  const { report, isLoading, error } = usePenetrationTest(orgId, reportId);
  const { progress } = usePenetrationTestProgress(orgId, reportId, report?.status);
  const { findings, isLoading: findingsLoading } = useScanFindings(
    orgId,
    reportId,
    isReportInProgress(report?.status ?? 'provisioning'),
  );

  if (isLoading && !report) {
    return (
      <div className="flex min-h-[220px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (error || !report) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-destructive" />
            Unable to load report
          </CardTitle>
          <CardDescription>
            {error instanceof Error ? error.message : 'No report found for this organization.'}
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const isInProgress = isReportInProgress(report.status);
  const safeTemporalUiUrl =
    report.temporalUiUrl ? toSafeExternalHttpUrl(report.temporalUiUrl) : null;
  const runFailureReason = report.failedReason ?? report.error ?? null;

  const openArtifact = async (path: string, filename?: string): Promise<void> => {
    try {
      const response = await api.raw(path, {
        method: 'GET',
        organizationId: orgId,
        headers: {
          Accept: filename ? 'application/pdf' : 'text/markdown',
        },
      });

      if (!response.ok) {
        throw new Error(await parseResponseError(response));
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);

      if (filename) {
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        window.open(objectUrl, '_blank', 'noopener,noreferrer');
      }

      window.setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
      }, 60_000);
    } catch (artifactError) {
      toast.error(
        artifactError instanceof Error
          ? artifactError.message
          : 'Failed to open report artifact',
      );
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
          Back to reports
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Report summary</CardTitle>
          <CardDescription>
            Track run status, view links, and access artifacts when complete.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <p className="text-muted-foreground">Status</p>
              <Badge variant={statusVariant[report.status]}>{statusLabel[report.status]}</Badge>
            </div>
            <div>
              <p className="text-muted-foreground">Created</p>
              <p>{formatReportDate(report.createdAt)}</p>
            </div>
            <div className="md:col-span-2">
              <p className="text-muted-foreground">Target URL</p>
              <p className="break-all text-xs">{report.targetUrl}</p>
            </div>
            <div className="md:col-span-2">
              <p className="text-muted-foreground">Repository</p>
              <p className="break-all text-xs">{report.repoUrl || '-'}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Last update</p>
              <p>{formatReportDate(report.updatedAt)}</p>
            </div>
          </div>

          {runFailureReason && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              <p className="font-medium">Run error</p>
              <p>{runFailureReason}</p>
            </div>
          )}

          {isInProgress && progress ? (
            <div className="rounded-md border p-3 text-sm">
              <p className="font-medium">Current progress</p>
              <p className="text-muted-foreground">
                {`In progress${typeof progress.completedAgents === 'number' && typeof progress.totalAgents === 'number' ? ` (${progress.completedAgents}/${progress.totalAgents})` : ''}`}
              </p>
            </div>
          ) : null}

          {report.authenticatedTestingConsent ? (
            <div>
              <p className="text-muted-foreground">Mode</p>
              <Badge variant="outline">
                Authenticated · {report.authActiveMode ? 'active' : 'read-only'}
              </Badge>
            </div>
          ) : null}

          {report.deploymentFingerprint &&
          (report.deploymentFingerprint.commitSha || report.deploymentFingerprint.branch) ? (
            <div className="rounded-md border p-3 text-sm">
              <p className="font-medium">Deployed version (fingerprinted)</p>
              <div className="mt-2 grid gap-2 md:grid-cols-2">
                {report.deploymentFingerprint.commitSha ? (
                  <div>
                    <p className="text-muted-foreground text-xs">Commit</p>
                    <p className="font-mono text-xs break-all">
                      {report.deploymentFingerprint.commitSha}
                    </p>
                  </div>
                ) : null}
                {report.deploymentFingerprint.branch ? (
                  <div>
                    <p className="text-muted-foreground text-xs">Branch</p>
                    <p className="font-mono text-xs">{report.deploymentFingerprint.branch}</p>
                  </div>
                ) : null}
                {report.deploymentFingerprint.confidence ? (
                  <div>
                    <p className="text-muted-foreground text-xs">Confidence</p>
                    <p className="text-xs">{report.deploymentFingerprint.confidence}</p>
                  </div>
                ) : null}
                {typeof report.deploymentFingerprint.commitsBehindHead === 'number' ? (
                  <div>
                    <p className="text-muted-foreground text-xs">Commits behind HEAD</p>
                    <p className="text-xs">
                      {report.deploymentFingerprint.commitsBehindHead}
                      {report.deploymentFingerprint.isStale ? ' (stale)' : ''}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Deliverables</CardTitle>
          <CardDescription>Open report outputs after completion.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            onClick={() =>
              void openArtifact(
                `/v1/security-penetration-tests/${encodeURIComponent(report.id)}/report`,
              )
            }
          >
            <FileText className="mr-2 h-4 w-4" />
            View markdown
          </Button>
          {report.status === 'completed' ? (
            <>
              <Button
                variant="outline"
                onClick={() =>
                  void openArtifact(
                    `/v1/security-penetration-tests/${encodeURIComponent(report.id)}/pdf`,
                    `penetration-test-${report.id}.pdf`,
                  )
                }
              >
                <ExternalLink className="mr-2 h-4 w-4" />
                Download PDF
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  void openArtifact(
                    `/v1/security-penetration-tests/${encodeURIComponent(report.id)}/sarif`,
                    `penetration-test-${report.id}.sarif`,
                  )
                }
                title="SARIF 2.1.0 — upload to GitHub Advanced Security / GitLab / ADO"
              >
                <FileJson className="mr-2 h-4 w-4" />
                SARIF export
              </Button>
            </>
          ) : null}
          {safeTemporalUiUrl ? (
            <Button
              variant="outline"
              onClick={() => {
                window.open(safeTemporalUiUrl, '_blank', 'noopener,noreferrer');
              }}
            >
              <ExternalLink className="mr-2 h-4 w-4" />
              Open temporal UI
            </Button>
          ) : null}
        </CardContent>
      </Card>

      {/* Findings — grouped by agent, with validation badges */}
      {report.status === 'completed' || findings.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Findings ({findings.length})</CardTitle>
            <CardDescription>
              Grouped by specialist agent. Validated findings ship with a working PoC.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {findingsLoading && findings.length === 0 ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            ) : findings.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No findings yet. {isReportInProgress(report.status) ? 'Scan still in progress — findings appear live.' : 'The scan ran clean.'}
              </p>
            ) : (
              groupFindingsByAgent(findings).map(([agent, group]) => (
                <div key={agent} className="space-y-2">
                  <div className="flex items-center gap-2 border-b pb-1">
                    <h4 className="text-sm font-semibold">{AGENT_LABELS[agent] ?? agent}</h4>
                    <span className="text-xs text-muted-foreground">({group.length})</span>
                  </div>
                  <div className="space-y-3">
                    {group.map((f) => (
                      <div key={f.id} className="rounded-md border bg-card p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="text-xs text-muted-foreground">{f.externalId}</code>
                          <Badge variant={SEVERITY_BADGE[f.severity] ?? 'secondary'}>
                            {f.severity}
                          </Badge>
                          {FINDING_STATUS_META[f.status] ? (
                            <span
                              className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${FINDING_STATUS_META[f.status]!.color}`}
                              title={f.statusChangedNote ?? undefined}
                            >
                              {FINDING_STATUS_META[f.status]!.label}
                            </span>
                          ) : null}
                          {report.status === 'completed' && f.status === 'CONFIRMED' ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="ml-auto h-7"
                              title="Re-test just this finding to prove the fix landed. Runs the originating agent only, read-only."
                              onClick={() =>
                                router.push(
                                  `/${orgId}/security/penetration-tests/${encodeURIComponent(report.id)}/verify/${encodeURIComponent(f.externalId)}`,
                                )
                              }
                            >
                              <ShieldCheck className="mr-1 h-3.5 w-3.5" />
                              Verify fix
                            </Button>
                          ) : null}
                          {f.validationStatus ? (
                            <span
                              className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${VALIDATION_META[f.validationStatus].color}`}
                              title={f.validationStatus === 'VALIDATED' ? 'Exploit reproduced with PoC' : f.validationStatus === 'FALSE_POSITIVE' ? 'Validator disproved this finding' : 'Not yet validated'}
                            >
                              {VALIDATION_META[f.validationStatus].label}
                            </span>
                          ) : null}
                          {f.cweId ? (
                            <a
                              href={`https://cwe.mitre.org/data/definitions/${f.cweId}.html`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-primary hover:underline"
                            >
                              CWE-{f.cweId}
                            </a>
                          ) : null}
                          {typeof f.cvssScore === 'number' ? (
                            <span className="text-xs text-muted-foreground">
                              CVSS {f.cvssScore.toFixed(1)}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-sm font-medium">{f.title}</p>
                        {f.description ? (
                          <p className="mt-1 line-clamp-3 text-xs text-muted-foreground">
                            {f.description}
                          </p>
                        ) : null}
                        {f.affectedAssets.length > 0 ? (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {f.affectedAssets.slice(0, 3).map((a) => (
                              <code
                                key={a}
                                className="rounded bg-muted px-1.5 py-0.5 text-xs"
                              >
                                {a}
                              </code>
                            ))}
                            {f.affectedAssets.length > 3 ? (
                              <span className="text-xs text-muted-foreground">
                                +{f.affectedAssets.length - 3} more
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* Compliance upsell — shown only on completed reports for orgs that haven't
          done compliance onboarding yet. The natural moment: they just got a list
          of security gaps that compliance frameworks are designed to prevent. */}
      {report.status === 'completed' && !complianceOnboardingCompleted ? (
        <ComplianceUpsellCard orgId={orgId} findingCount={findings.length} />
      ) : null}
    </div>
  );
}
