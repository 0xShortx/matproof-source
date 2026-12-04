'use client';

import { Button, PageHeader, PageLayout } from '@matproof/ui';
import { Badge } from '@matproof/ui/badge';
import { Loader2, ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  usePenetrationTest,
  useScanFindings,
  useVerifyFindingFix,
} from '../../../hooks/use-penetration-tests';
import {
  GreyboxAuthFields,
  buildGreyboxAuth,
  emptyGreyboxState,
  type GreyboxFormState,
} from '../../../_components/greybox-auth-fields';

interface VerifyFixPageClientProps {
  orgId: string;
  reportId: string;
  externalId: string;
}

const SEVERITY_BADGE: Record<string, 'destructive' | 'secondary' | 'outline' | 'default'> = {
  CRITICAL: 'destructive',
  HIGH: 'destructive',
  MEDIUM: 'default',
  LOW: 'outline',
  INFO: 'secondary',
};

export function VerifyFixPageClient({
  orgId,
  reportId,
  externalId,
}: VerifyFixPageClientProps) {
  const router = useRouter();
  const { report, isLoading: reportLoading } = usePenetrationTest(orgId, reportId);
  const { findings, isLoading: findingsLoading } = useScanFindings(orgId, reportId, false);
  const { verifyFix, isVerifying } = useVerifyFindingFix(orgId);
  const [gb, setGb] = useState<GreyboxFormState>(emptyGreyboxState);

  const finding = findings.find((f) => f.externalId === externalId);
  const parentWasAuthenticated = Boolean(report?.authenticatedTestingConsent);

  // The parent scan's credentials were deleted on completion (by design),
  // so an authenticated finding needs them re-supplied — pre-open the
  // grey-box section to make that obvious.
  useEffect(() => {
    if (parentWasAuthenticated) {
      setGb((current) => (current.enabled ? current : { ...current, enabled: true }));
    }
  }, [parentWasAuthenticated]);

  const backToReport = () =>
    router.push(`/${orgId}/security/penetration-tests/${reportId}`);

  const handleVerify = async (): Promise<void> => {
    const built = buildGreyboxAuth(gb);
    if (!built.ok) {
      toast.error(built.error);
      return;
    }
    // The API enforces this too: an unauthenticated retest of an
    // authenticated finding could falsely mark the fix as verified.
    if (parentWasAuthenticated && !built.auth) {
      toast.error(
        'The original scan ran authenticated — re-enter login credentials to verify this finding.',
      );
      return;
    }
    try {
      const retest = await verifyFix(reportId, externalId, {
        auth: built.auth,
      });
      toast.success('Verification retest started');
      router.push(`/${orgId}/security/penetration-tests/${retest.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to start retest');
    }
  };

  if ((reportLoading && !report) || (findingsLoading && findings.length === 0)) {
    return (
      <div className="flex min-h-[220px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  const notVerifiable =
    !finding ||
    finding.status !== 'CONFIRMED' ||
    report?.status !== 'completed';

  return (
    <PageLayout>
      <PageHeader
        title="Verify fix"
        actions={
          <Button variant="outline" onClick={backToReport}>
            Back to report
          </Button>
        }
      >
        Re-test a single finding to prove the fix landed. Sentinel runs only the
        agent that found it, read-only, in minutes — and records the result as
        remediation evidence.
      </PageHeader>

      <form
        className="mx-auto w-full max-w-3xl space-y-8 pb-24"
        onSubmit={(e) => {
          e.preventDefault();
          void handleVerify();
        }}
      >
        {/* ─── Finding ── */}
        <section className="rounded-lg border p-5 space-y-3">
          <div>
            <h3 className="text-base font-semibold">Finding under verification</h3>
            <p className="text-sm text-muted-foreground">
              From scan <code className="text-xs">{reportId}</code> against{' '}
              <span className="break-all">{report?.targetUrl ?? '…'}</span>
            </p>
          </div>
          {finding ? (
            <div className="rounded-md border bg-card p-3">
              <div className="flex flex-wrap items-center gap-2">
                <code className="text-xs text-muted-foreground">{finding.externalId}</code>
                <Badge variant={SEVERITY_BADGE[finding.severity] ?? 'secondary'}>
                  {finding.severity}
                </Badge>
                {finding.status !== 'CONFIRMED' ? (
                  <Badge variant="outline">{finding.status.replace(/_/g, ' ')}</Badge>
                ) : null}
              </div>
              <p className="mt-1 text-sm font-medium">{finding.title}</p>
            </div>
          ) : (
            <p className="text-sm text-destructive">
              Finding {externalId} was not found on this scan.
            </p>
          )}
          {finding && finding.status !== 'CONFIRMED' ? (
            <p className="text-sm text-muted-foreground">
              This finding is already marked{' '}
              {finding.status.replace(/_/g, ' ').toLowerCase()} — there is nothing to
              verify.
            </p>
          ) : null}
          {report && report.status !== 'completed' ? (
            <p className="text-sm text-muted-foreground">
              Fix verification requires a completed parent scan.
            </p>
          ) : null}
        </section>

        {/* ─── What will run ── */}
        <section className="rounded-lg border p-5 space-y-2 text-sm">
          <h3 className="text-base font-semibold">What will run</h3>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            <li>
              A focused retest of just this finding — only the originating agent
              runs, so it finishes in minutes, not hours.
            </li>
            <li>All requests are read-only; state-changing requests are blocked.</li>
            <li>
              If the finding no longer reproduces it is marked{' '}
              <strong>remediated</strong>, the linked compliance finding closes,
              and its corrective action is verified with the retest recorded as
              evidence in the audit trail.
            </li>
            <li>
              If it still reproduces, the corrective action gets a dated
              &ldquo;still reproduces&rdquo; note and stays open.
            </li>
          </ul>
        </section>

        {/* ─── Grey-box credentials ── */}
        <section className="space-y-2">
          {parentWasAuthenticated ? (
            <p className="text-sm text-muted-foreground">
              The original scan ran <strong>authenticated</strong>. Its credentials
              were deleted when it completed, so re-enter them below — without a
              login, an authenticated finding can&apos;t be re-tested and the result
              will be inconclusive.
            </p>
          ) : null}
          <GreyboxAuthFields
            value={gb}
            onChange={setGb}
            allowActiveMode={false}
            readOnlyNote="Verification retests always run read-only — state-changing requests are blocked."
          />
        </section>

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={isVerifying || notVerifiable}>
            {isVerifying ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="mr-2 h-4 w-4" />
            )}
            Start verification retest
          </Button>
          <Button type="button" variant="outline" onClick={backToReport}>
            Cancel
          </Button>
        </div>
      </form>
    </PageLayout>
  );
}
