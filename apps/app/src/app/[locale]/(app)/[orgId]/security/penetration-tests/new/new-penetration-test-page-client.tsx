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
import { useLocale } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { useSearchParams } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  connectGithubViaPat,
  getGithubAppInstallUrl,
  useCreatePenetrationTest,
  useGithubRepos,
  usePentestBillingStatus,
} from '../hooks/use-penetration-tests';
import {
  useIntegrationConnections,
  useIntegrationMutations,
} from '@/hooks/use-integration-platform';
import {
  GreyboxAuthFields,
  buildGreyboxAuth,
  emptyGreyboxState,
  type GreyboxFormState,
} from '../_components/greybox-auth-fields';

interface NewPenetrationTestPageClientProps {
  orgId: string;
}

const hasProtocol = (value: string): boolean => /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(value);

const normalizeTargetUrl = (value: string): string | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const normalized = hasProtocol(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    new URL(normalized);
    return normalized;
  } catch {
    return null;
  }
};

export function NewPenetrationTestPageClient({ orgId }: NewPenetrationTestPageClientProps) {
  const router = useRouter();
  const locale = useLocale();
  const searchParams = useSearchParams();

  // Prefill from ?target= & ?repo= (used by the "Re-run" action on the list page).
  const [targetUrl, setTargetUrl] = useState(() => searchParams.get('target') ?? '');
  const [additionalTargets, setAdditionalTargets] = useState('');
  const [repoUrl, setRepoUrl] = useState(() => searchParams.get('repo') ?? '');
  const [pushFindingsToGithub, setPushFindingsToGithub] = useState(false);
  const [isConnectingGithub, setIsConnectingGithub] = useState(false);
  const [showPatPanel, setShowPatPanel] = useState(false);
  const [patValue, setPatValue] = useState('');
  const [isSubmittingPat, setIsSubmittingPat] = useState(false);
  const [confirmingOverage, setConfirmingOverage] = useState(false);

  // Grey-box authenticated testing (write-only; never pre-filled).
  const [gb, setGb] = useState<GreyboxFormState>(emptyGreyboxState);

  const backToList = () => router.push(`/${orgId}/security/penetration-tests`);

  const { status: billingStatus, mutate: refreshBillingStatus } =
    usePentestBillingStatus(orgId);
  const includedRuns = billingStatus?.includedRunsPerPeriod ?? null;
  const runsUsed = billingStatus?.runsThisPeriod ?? null;
  const nextRunIsOverage =
    includedRuns !== null && runsUsed !== null && runsUsed >= includedRuns;
  const overagePriceFormatted = (() => {
    const amount = billingStatus?.overageAmount;
    const currency = billingStatus?.overageCurrency;
    if (!amount || !currency) return null;
    try {
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: currency.toUpperCase(),
      }).format(amount / 100);
    } catch {
      return `${(amount / 100).toFixed(2)} ${currency.toUpperCase()}`;
    }
  })();
  const periodEndFormatted = billingStatus?.currentPeriodEnd
    ? new Date(billingStatus.currentPeriodEnd).toLocaleDateString(locale, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null;

  const { repos: githubRepos, mutate: refreshGithubRepos } = useGithubRepos(orgId);
  const { connections } = useIntegrationConnections();
  const githubConnected = connections.some(
    (c) => c.providerSlug === 'github' && c.status === 'active',
  );
  const { startOAuth } = useIntegrationMutations();
  const { createReport, isCreating } = useCreatePenetrationTest(orgId);

  const handleInstallGithubApp = async () => {
    const url = await getGithubAppInstallUrl(orgId);
    if (!url) {
      toast.error('Could not generate the install link. Try Connect GitHub or paste a PAT below.');
      return;
    }
    window.location.href = url;
  };

  // Post-install toast: API callback redirects here with ?github_app=installed.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const flag = params.get('github_app');
    if (!flag) return;
    if (flag === 'installed') {
      toast.success('GitHub App installed — your selected repos should appear below.');
      void refreshGithubRepos();
    } else if (flag === 'error') {
      toast.error(`GitHub App install failed: ${params.get('reason') ?? 'unknown error'}`);
    }
    params.delete('github_app');
    params.delete('reason');
    const search = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${search ? `?${search}` : ''}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmitPat = async () => {
    if (!patValue.trim() || isSubmittingPat) return;
    setIsSubmittingPat(true);
    try {
      const result = await connectGithubViaPat(orgId, patValue);
      if (result.ok) {
        toast.success(`Connected as ${result.login} — ${result.repoCount} repo${result.repoCount === 1 ? '' : 's'} now visible.`);
        setPatValue('');
        setShowPatPanel(false);
        await refreshGithubRepos();
      } else {
        toast.error(result.error || 'Could not validate the token.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unexpected error connecting via PAT.');
    } finally {
      setIsSubmittingPat(false);
    }
  };

  const handleConnectGithub = async () => {
    setIsConnectingGithub(true);
    const result = await startOAuth('github', window.location.href);
    if (result.authorizationUrl) {
      window.location.href = result.authorizationUrl;
    } else {
      toast.error(result.error ?? 'Failed to start GitHub connection');
      setIsConnectingGithub(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedTargetUrl = targetUrl.trim();
    if (!trimmedTargetUrl) {
      toast.error('Target URL is required');
      return;
    }
    const normalizedTargetUrl = normalizeTargetUrl(trimmedTargetUrl);
    if (!normalizedTargetUrl) {
      toast.error('Enter a valid target URL');
      return;
    }

    // Overage gate — explicit confirm before charging the card.
    if (nextRunIsOverage && !confirmingOverage) {
      setConfirmingOverage(true);
      return;
    }

    const additionalTargetsParsed = additionalTargets
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => normalizeTargetUrl(s))
      .filter((s): s is string => !!s);
    const additionalTargetsField =
      additionalTargetsParsed.length > 0 ? additionalTargetsParsed : undefined;

    // Validate + assemble grey-box auth via the shared helper.
    const built = buildGreyboxAuth(gb);
    if (!built.ok) {
      toast.error(built.error);
      return;
    }

    try {
      const response = await createReport({
        targetUrl: normalizedTargetUrl,
        repoUrl: repoUrl.trim() || undefined,
        additionalTargets: additionalTargetsField,
        pushFindingsToGithub: pushFindingsToGithub && !!repoUrl.trim(),
        authenticatedTestingConsent: gb.enabled ? built.consent : undefined,
        authActiveMode: gb.enabled ? built.activeMode : undefined,
        auth: built.auth,
        acceptOverage: nextRunIsOverage,
      });

      void refreshBillingStatus();
      toast.success(
        nextRunIsOverage && overagePriceFormatted
          ? `Penetration test queued — ${overagePriceFormatted} charged.`
          : 'Penetration test queued successfully.',
      );
      router.push(`/${orgId}/security/penetration-tests/${response.id}`);
    } catch (error) {
      setConfirmingOverage(false);
      toast.error(error instanceof Error ? error.message : 'Could not queue a new report');
    }
  };

  return (
    <PageLayout>
      <PageHeader
        title="New penetration test"
        actions={
          <Button variant="outline" onClick={backToList}>
            Back to reports
          </Button>
        }
      >
        Queue an AI-orchestrated penetration test powered by Matproof Sentinel.
      </PageHeader>

      <form className="mx-auto w-full max-w-3xl space-y-8 pb-24" onSubmit={handleSubmit}>
        {/* Quota / overage notice */}
        <div className="space-y-2 text-sm text-muted-foreground">
          {includedRuns !== null && runsUsed !== null ? (
            <p>
              You&apos;ve used <strong>{runsUsed} of {includedRuns}</strong> included runs this
              period{periodEndFormatted ? ` (resets ${periodEndFormatted})` : ''}.
            </p>
          ) : (
            <p>
              Your subscription includes a monthly quota of penetration test runs. Additional runs
              are charged as overage.
            </p>
          )}
          {nextRunIsOverage ? (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-amber-900">
              Starting another run will charge{' '}
              <strong>{overagePriceFormatted ?? 'an overage fee'}</strong> to your card on file.
            </p>
          ) : null}
        </div>

        {/* ─── Target ── */}
        <section className="rounded-lg border p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold">Target</h3>
            <p className="text-sm text-muted-foreground">What Sentinel should scan.</p>
          </div>
          <div>
            <Label htmlFor="targetUrl">Target URL</Label>
            <Input
              id="targetUrl"
              value={targetUrl}
              placeholder="https://example.com"
              onChange={(event) => setTargetUrl(event.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="additionalTargets">
              Additional targets <span className="text-xs text-muted-foreground">(optional)</span>
            </Label>
            <textarea
              id="additionalTargets"
              value={additionalTargets}
              rows={3}
              placeholder={'https://qa.example.com\nhttps://dev.example.com\nhttps://api.example.com'}
              onChange={(event) => setAdditionalTargets(event.target.value)}
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 font-mono"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              One URL per line. Recon will include these in the enumeration seed set alongside the
              primary target. Max 50.
            </p>
          </div>
        </section>

        {/* ─── Source code (optional) ── */}
        <section className="rounded-lg border p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold">Source code <span className="text-sm font-normal text-muted-foreground">(optional)</span></h3>
            <p className="text-sm text-muted-foreground">
              Connect a repo to run source-code analysis (Semgrep + Gitleaks) alongside the
              black-box scan.
            </p>
          </div>
          <div>
            <Label htmlFor="repoUrl">Repository URL</Label>
            {githubConnected ? (
              <Select value={repoUrl} onValueChange={setRepoUrl}>
                <SelectTrigger id="repoUrl">
                  <SelectValue placeholder="Select a repository (optional)" />
                </SelectTrigger>
                <SelectContent>
                  {githubRepos.map((repo) => (
                    <SelectItem key={repo.id} value={repo.htmlUrl}>
                      {repo.fullName}
                      {repo.private ? ' (private)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                id="repoUrl"
                value={repoUrl}
                placeholder="https://github.com/org/repo"
                onChange={(event) => setRepoUrl(event.target.value)}
              />
            )}
            {githubConnected && (
              <Input
                className="mt-1"
                value={githubRepos.some((r) => r.htmlUrl === repoUrl) ? '' : repoUrl}
                placeholder="or paste URL manually"
                onChange={(event) => setRepoUrl(event.target.value)}
              />
            )}
            {githubConnected && githubRepos.length === 0 ? (
              <div className="mt-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                <p className="font-semibold">GitHub is connected but we can&apos;t see any of your repositories.</p>
                <p className="mt-1">
                  This usually means your GitHub organization has a third-party application policy that blocks
                  our OAuth app. Three ways to unblock, in order of preference:
                </p>
                <ol className="mt-2 list-decimal space-y-1 pl-4">
                  <li>
                    <button type="button" className="font-semibold underline" onClick={handleInstallGithubApp}>
                      Install our GitHub App →
                    </button>{' '}
                    You pick exactly which repos. Works regardless of org policy.
                  </li>
                  <li>
                    Ask a GitHub org admin to approve Matproof at{' '}
                    <code className="rounded bg-amber-100 px-1">
                      github.com/organizations/&lt;YOUR_ORG&gt;/settings/oauth_application_policy
                    </code>
                    .
                  </li>
                  <li>
                    Use a Personal Access Token.{' '}
                    <button type="button" className="font-semibold underline" onClick={() => setShowPatPanel((v) => !v)}>
                      {showPatPanel ? 'Hide' : 'Paste a token →'}
                    </button>
                  </li>
                </ol>
                {showPatPanel ? (
                  <div className="mt-3 rounded border border-amber-200 bg-white p-3">
                    <p className="text-xs text-gray-700">
                      Create a classic PAT at{' '}
                      <a
                        href="https://github.com/settings/tokens/new?scopes=repo,read:org&description=Matproof%20Sentinel"
                        target="_blank"
                        rel="noreferrer"
                        className="underline"
                      >
                        github.com/settings/tokens
                      </a>{' '}
                      with at least <code className="rounded bg-gray-100 px-1">repo</code> scope, then paste it
                      below. We store it encrypted and use it only for source-code scans.
                    </p>
                    <Input
                      className="mt-2 font-mono"
                      type="password"
                      value={patValue}
                      placeholder="ghp_… or github_pat_…"
                      onChange={(event) => setPatValue(event.target.value)}
                    />
                    <div className="mt-2 flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setShowPatPanel(false);
                          setPatValue('');
                        }}
                        disabled={isSubmittingPat}
                      >
                        Cancel
                      </Button>
                      <Button type="button" size="sm" onClick={handleSubmitPat} disabled={isSubmittingPat || !patValue.trim()}>
                        {isSubmittingPat ? (
                          <>
                            <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                            Validating…
                          </>
                        ) : (
                          'Connect via token'
                        )}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
            {githubConnected ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Optional. Leave blank to run a black-box scan.
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" size="sm" onClick={handleInstallGithubApp}>
                    Install GitHub App (recommended)
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={handleConnectGithub} disabled={isConnectingGithub}>
                    {isConnectingGithub ? (
                      <>
                        <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                        Connecting...
                      </>
                    ) : (
                      'Connect via OAuth (legacy)'
                    )}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  The App lets you pick exactly which repos we can access and works regardless of any
                  third-party-app policy on your GitHub org.
                </p>
              </div>
            )}
          </div>
          {repoUrl.trim() ? (
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={pushFindingsToGithub}
                onChange={(event) => setPushFindingsToGithub(event.target.checked)}
              />
              <span>
                Also create GitHub Issues for CRITICAL and HIGH findings.
                <span className="ml-1 text-xs text-muted-foreground">
                  One issue per finding, labelled <code>matproof / pentest / &lt;severity&gt;</code>. Requires the
                  Matproof GitHub App installed on the selected repo.
                </span>
              </span>
            </label>
          ) : null}
        </section>

        {/* ─── Authenticated (grey-box) testing ── */}
        <section className="rounded-lg border p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold">Authenticated (grey-box) testing</h3>
            <p className="text-sm text-muted-foreground">
              Optional. Provide a login so Sentinel tests the post-login surface.
            </p>
          </div>
          <GreyboxAuthFields value={gb} onChange={setGb} allowActiveMode showAdvanced />
        </section>

        {/* ─── Action bar ── */}
        <div className="flex items-center justify-end gap-2">
          {confirmingOverage ? (
            <>
              <Button variant="outline" type="button" onClick={() => setConfirmingOverage(false)} disabled={isCreating}>
                Back
              </Button>
              <Button type="submit" disabled={isCreating}>
                {isCreating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Charging...
                  </>
                ) : (
                  `Confirm ${overagePriceFormatted ?? 'overage'} charge`
                )}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" type="button" onClick={backToList}>
                Cancel
              </Button>
              <Button type="submit" disabled={isCreating}>
                {isCreating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Starting...
                  </>
                ) : nextRunIsOverage ? (
                  'Review charge'
                ) : (
                  'Start penetration test'
                )}
              </Button>
            </>
          )}
        </div>
      </form>
    </PageLayout>
  );
}
