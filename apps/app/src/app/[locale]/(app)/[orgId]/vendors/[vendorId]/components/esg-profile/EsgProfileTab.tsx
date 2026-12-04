'use client';

import { useEsgProfile, useEsgMonitoringLogs, useCsrdActions } from '@/hooks/use-csrd';
import type { CsrdQuestionnaire } from '@/hooks/use-csrd';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@matproof/ui/card';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import { Stack, Text } from '@matproof/ui';
import { useState } from 'react';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';
import { SendQuestionnaireDialog } from './SendQuestionnaireDialog';
import { QuestionnaireResponsesSheet } from './QuestionnaireResponsesSheet';

interface EsgProfileTabProps {
  vendorId: string;
  orgId: string;
}

// ─── Status badge helpers ──────────────────────────────────────────────────────

function SanctionsBadge({ status }: { status: string }) {
  const config: Record<string, { label: string; variant: 'default' | 'destructive' | 'secondary' | 'outline' }> = {
    not_screened: { label: 'Not Screened', variant: 'secondary' },
    clear: { label: 'Clear', variant: 'default' },
    potential_match: { label: 'Potential Match', variant: 'destructive' },
    confirmed_match: { label: 'Confirmed Match', variant: 'destructive' },
    screened_manual: { label: 'Manually Cleared', variant: 'outline' },
  };
  const c = config[status] ?? { label: status, variant: 'secondary' as const };
  return <Badge variant={c.variant}>{c.label}</Badge>;
}

function LeiStatusBadge({ status }: { status: string }) {
  const config: Record<string, { label: string; variant: 'default' | 'destructive' | 'secondary' | 'outline' }> = {
    not_verified: { label: 'Not Verified', variant: 'secondary' },
    pending: { label: 'Pending', variant: 'secondary' },
    verified: { label: 'Verified', variant: 'default' },
    invalid: { label: 'Invalid', variant: 'destructive' },
    lapsed: { label: 'Lapsed', variant: 'outline' },
  };
  const c = config[status] ?? { label: status, variant: 'secondary' as const };
  return <Badge variant={c.variant}>{c.label}</Badge>;
}

function DueDiligenceBadge({ status }: { status: string }) {
  const config: Record<string, { label: string; variant: 'default' | 'destructive' | 'secondary' | 'outline' }> = {
    not_started: { label: 'Not Started', variant: 'secondary' },
    screened: { label: 'Screened', variant: 'outline' },
    in_progress: { label: 'In Progress', variant: 'secondary' },
    completed: { label: 'Completed', variant: 'default' },
    remediation: { label: 'Remediation', variant: 'destructive' },
    terminated: { label: 'Terminated', variant: 'destructive' },
    excepted: { label: 'Excepted (VSME)', variant: 'outline' },
  };
  const c = config[status] ?? { label: status, variant: 'secondary' as const };
  return <Badge variant={c.variant}>{c.label}</Badge>;
}

function EventTypeBadge({ type }: { type: string }) {
  const isAlert = type.includes('match') || type.includes('invalid');
  return (
    <Badge variant={isAlert ? 'destructive' : 'outline'} className="text-xs font-mono">
      {type.replace(/_/g, ' ')}
    </Badge>
  );
}

// ─── Main component ────────────────────────────────────────────────────────────

const QUESTIONNAIRE_TYPE_LABELS: Record<string, string> = {
  tier1_screening: 'Tier 1 Screening',
  vsme_basic: 'VSME Basic',
  full_due_diligence: 'Full Due Diligence',
  climate_specific: 'Climate & GHG',
};

export function EsgProfileTab({ vendorId, orgId }: EsgProfileTabProps) {
  const [isScreening, setIsScreening] = useState(false);
  const [isVerifyingLei, setIsVerifyingLei] = useState(false);
  const [isSendDialogOpen, setIsSendDialogOpen] = useState(false);
  const [selectedQuestionnaire, setSelectedQuestionnaire] = useState<CsrdQuestionnaire | null>(null);

  const { data: profileResponse, mutate: refreshProfile, isLoading } = useEsgProfile(vendorId, {
    organizationId: orgId,
  });

  const { data: logsResponse } = useEsgMonitoringLogs(vendorId, {
    organizationId: orgId,
    limit: 10,
  });

  const { screenSanctions, verifyLei } = useCsrdActions(orgId);

  const profile = profileResponse?.data;
  const logs = logsResponse?.data ?? [];

  const handleScreenSanctions = async () => {
    setIsScreening(true);
    try {
      await screenSanctions(vendorId);
      await refreshProfile();
      toast.success('Sanctions screening complete');
    } catch {
      toast.error('Sanctions screening failed');
    } finally {
      setIsScreening(false);
    }
  };

  const handleVerifyLei = async () => {
    setIsVerifyingLei(true);
    try {
      await verifyLei(vendorId);
      await refreshProfile();
      toast.success('LEI verification complete');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'LEI verification failed';
      toast.error(message);
    } finally {
      setIsVerifyingLei(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardContent className="p-6">
              <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
              <div className="mt-3 h-3 w-2/3 animate-pulse rounded bg-muted" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <Stack gap="md">
      {/* ── Sanctions Screening ─────────────────────────────────────────────── */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between">
          <div>
            <CardTitle className="text-base">Sanctions Screening</CardTitle>
            <CardDescription>
              Daily screening via OpenSanctions (EU FSF · UN SC · OFAC · UKSL + 40 lists).
              Required by CSDDD Art. 7.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleScreenSanctions}
            disabled={isScreening}
          >
            {isScreening ? 'Screening...' : 'Run Now'}
          </Button>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <SanctionsBadge status={profile?.sanctionsStatus ?? 'not_screened'} />
            {profile?.sanctionsLastChecked && (
              <p className="text-sm text-muted-foreground">
                Last checked{' '}
                {formatDistanceToNow(new Date(profile.sanctionsLastChecked), { addSuffix: true })}
              </p>
            )}
          </div>
          {profile?.sanctionsMatchCount && profile.sanctionsMatchCount > 0 ? (
            <div className="mt-3 rounded-md border border-destructive/30 bg-destructive/5 p-3">
              <p className="text-sm font-medium text-destructive">
                {profile.sanctionsMatchCount} potential match
                {profile.sanctionsMatchCount !== 1 ? 'es' : ''} found — review required
              </p>
              {Array.isArray(profile.sanctionsMatchData) &&
                profile.sanctionsMatchData.map((match, i) => (
                  <div key={i} className="mt-1 text-xs text-muted-foreground">
                    {match.matchedName} — {match.list} (score: {match.score.toFixed(2)})
                  </div>
                ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* ── LEI Verification ─────────────────────────────────────────────────── */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between">
          <div>
            <CardTitle className="text-base">GLEIF LEI Verification</CardTitle>
            <CardDescription>
              Verify legal entity identity against GLEIF registry (2.5M+ entities).
              Required for ESRS digital reporting (iXBRL).
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleVerifyLei}
            disabled={isVerifyingLei}
          >
            {isVerifyingLei ? 'Verifying...' : 'Verify LEI'}
          </Button>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <LeiStatusBadge status={profile?.leiVerificationStatus ?? 'not_verified'} />
            {profile?.leiVerifiedAt && (
              <p className="text-sm text-muted-foreground">
                Verified{' '}
                {formatDistanceToNow(new Date(profile.leiVerifiedAt), { addSuffix: true })}
              </p>
            )}
          </div>
          {profile?.leiData && (
            <div className="mt-3 text-xs text-muted-foreground">
              {(profile.leiData as { entity?: { legalName?: { name?: string } } })
                ?.entity?.legalName?.name && (
                <span>
                  Legal name:{' '}
                  {
                    (profile.leiData as { entity?: { legalName?: { name?: string } } }).entity
                      ?.legalName?.name
                  }
                </span>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Due Diligence Status ─────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">CSDDD Due Diligence</CardTitle>
          <CardDescription>
            Due diligence process status per CSDDD Art. 8. Value chain cap applies to suppliers
            with &lt;1,000 employees.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div>
              <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">
                Status
              </p>
              <DueDiligenceBadge status={profile?.dueDiligenceStatus ?? 'not_started'} />
            </div>
            <div>
              <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">
                Value Chain Cap
              </p>
              <Badge variant={profile?.isValueChainCapped ? 'outline' : 'secondary'}>
                {profile?.isValueChainCapped ? 'Applies (VSME)' : 'Full assessment'}
              </Badge>
            </div>
            {profile?.employeeCount != null && (
              <div>
                <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">
                  Employees
                </p>
                <Text size="sm">{profile.employeeCount.toLocaleString()}</Text>
              </div>
            )}
            {profile?.countryRiskScore != null && (
              <div>
                <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">
                  Country Risk Score
                </p>
                <div className="flex items-center gap-1.5">
                  <div
                    className={`h-2 w-2 rounded-full ${
                      profile.countryRiskScore >= 70
                        ? 'bg-destructive'
                        : profile.countryRiskScore >= 40
                          ? 'bg-yellow-500'
                          : 'bg-green-500'
                    }`}
                  />
                  <Text size="sm">{profile.countryRiskScore.toFixed(0)} / 100</Text>
                </div>
              </div>
            )}
            {profile?.nextReviewDue && (
              <div>
                <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">
                  Next Review
                </p>
                <p className="text-sm">
                  {new Date(profile.nextReviewDue).toLocaleDateString()}
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ── GHG Scope 3 ──────────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">GHG Scope 3 Emissions</CardTitle>
          <CardDescription>
            Value chain emissions per ESRS E1-6. Category 1 (Purchased Goods &amp; Services) is
            typically the most significant category.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {profile?.scope3TotalTco2e != null ? (
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-semibold">
                {profile.scope3TotalTco2e.toLocaleString(undefined, { maximumFractionDigits: 1 })}
              </span>
              <p className="text-sm text-muted-foreground">
                tCO₂e
              </p>
              {profile.scope3ReportingYear && (
                <p className="text-sm text-muted-foreground">
                  · FY{profile.scope3ReportingYear}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No Scope 3 data yet. Send a climate-specific questionnaire to collect emission data.
            </p>
          )}
        </CardContent>
      </Card>

      {/* ── ESG Business Conduct ─────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Business Conduct (ESRS G1)</CardTitle>
          <CardDescription>
            Anti-corruption and governance indicators per ESRS G1-1 and G1-3.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <PolicyIndicator
              label="Anti-Corruption Policy"
              value={profile?.hasAntiCorruptionPolicy}
            />
            <PolicyIndicator
              label="Whistleblower Channel"
              value={profile?.hasWhistleblowerChannel}
            />
            <PolicyIndicator
              label="Labor Concerns"
              value={profile?.hasLaborConcerns}
              invertColors
            />
          </div>
        </CardContent>
      </Card>

      {/* ── Questionnaires ──────────────────────────────────────────────────── */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between">
          <div>
            <CardTitle className="text-base">ESG Questionnaires</CardTitle>
            <CardDescription>
              Collect ESRS-compliant data directly from the supplier via structured questionnaires.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsSendDialogOpen(true)}
            disabled={!profile}
          >
            + Send questionnaire
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {profile && (profile.questionnaires?.length ?? 0) > 0 ? (
            <div className="divide-y">
              {(profile.questionnaires ?? []).map((q) => (
                <div key={q.id} className="flex items-center justify-between px-6 py-3 gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {QUESTIONNAIRE_TYPE_LABELS[q.questionnaireType] ?? q.questionnaireType}
                      <span className="ml-2 font-normal text-muted-foreground">FY{q.reportingYear}</span>
                    </p>
                    {q.sentToEmail && (
                      <p className="text-xs text-muted-foreground">{q.sentToEmail}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {q.dueDate && new Date(q.dueDate) < new Date() && q.status !== 'submitted' && (
                      <Badge variant="destructive">Overdue</Badge>
                    )}
                    <Badge variant={
                      q.status === 'submitted' ? 'default' :
                      q.status === 'sent' || q.status === 'in_progress' ? 'secondary' :
                      'outline'
                    }>
                      {q.status.replace(/_/g, ' ')}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedQuestionnaire(q)}
                    >
                      View
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-6 py-8 text-center">
              <p className="text-sm text-muted-foreground">
                No questionnaires sent yet. Click &quot;Send questionnaire&quot; to collect ESRS data from
                this supplier.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Dialogs / Sheets ─────────────────────────────────────────────────── */}
      {profile && (
        <SendQuestionnaireDialog
          open={isSendDialogOpen}
          onOpenChange={setIsSendDialogOpen}
          vendorEsgProfileId={profile.id}
          orgId={orgId}
          onCreated={() => { void refreshProfile(); }}
        />
      )}

      {selectedQuestionnaire && (
        <QuestionnaireResponsesSheet
          questionnaire={selectedQuestionnaire}
          orgId={orgId}
          open={selectedQuestionnaire !== null}
          onOpenChange={(open) => { if (!open) setSelectedQuestionnaire(null); }}
        />
      )}

      {/* ── Audit Trail ──────────────────────────────────────────────────────── */}
      {logs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">ESG Monitoring Audit Trail</CardTitle>
            <CardDescription>
              Immutable log of all ESG events. Required for ISSA 5000 assurance (effective Dec 15,
              2026).
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y">
              {logs.map((log) => (
                <div key={log.id} className="flex items-start gap-3 px-6 py-3">
                  <EventTypeBadge type={log.eventType} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">{log.summary}</p>
                    {log.source && (
                      <p className="text-xs text-muted-foreground">via {log.source}</p>
                    )}
                  </div>
                  <p className="shrink-0 text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(log.createdAt), { addSuffix: true })}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </Stack>
  );
}

function PolicyIndicator({
  label,
  value,
  invertColors = false,
}: {
  label: string;
  value: boolean | null | undefined;
  invertColors?: boolean;
}) {
  const isPositive = invertColors ? value === false : value === true;
  const isNegative = invertColors ? value === true : value === false;

  return (
    <div>
      <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      {value == null ? (
        <Text size="sm" variant="muted">
          Unknown
        </Text>
      ) : (
        <div className="flex items-center gap-1.5">
          <div
            className={`h-2 w-2 rounded-full ${
              isPositive ? 'bg-green-500' : isNegative ? 'bg-destructive' : 'bg-muted'
            }`}
          />
          <Text size="sm">{value ? 'Yes' : 'No'}</Text>
        </div>
      )}
    </div>
  );
}
