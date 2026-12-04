'use client';

import { api } from '@/lib/api-client';
import type {
  CreatePenetrationTestResponse,
  GreyboxAuthConfig,
  PentestCreateRequest,
  PentestProgress,
  PentestReportStatus,
  PentestRun,
} from '@/lib/security/penetration-tests-client';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useSWRConfig } from 'swr';
import useSWR from 'swr';
import { isReportInProgress, sortReportsByUpdatedAtDesc } from '../lib';

const reportListEndpoint = '/v1/security-penetration-tests';
const githubReposEndpoint = '/v1/security-penetration-tests/github/repos';
const githubPatEndpoint = '/v1/security-penetration-tests/github/personal-access-token';
const githubAppInstallUrlEndpoint = '/v1/security-penetration-tests/github/app/install-url';
const billingStatusEndpoint = '/v1/pentest-billing/status';
const reportEndpoint = (reportId: string): string =>
  `/v1/security-penetration-tests/${encodeURIComponent(reportId)}`;
const reportProgressEndpoint = (reportId: string): string =>
  `/v1/security-penetration-tests/${encodeURIComponent(reportId)}/progress`;
const inProgressStatus: readonly PentestReportStatus[] = [
  'provisioning',
  'cloning',
  'running',
];
const allStatuses: readonly PentestReportStatus[] = [
  'provisioning',
  'cloning',
  'running',
  'completed',
  'failed',
  'cancelled',
];

type ReportsSWRKey = readonly [endpoint: string, organizationId: string];

const githubReposKey = (organizationId: string): ReportsSWRKey =>
  [githubReposEndpoint, organizationId] as const;
const reportListKey = (organizationId: string): ReportsSWRKey =>
  [reportListEndpoint, organizationId] as const;
const reportKey = (organizationId: string, reportId: string): ReportsSWRKey =>
  [reportEndpoint(reportId), organizationId] as const;
const reportProgressKey = (
  organizationId: string,
  reportId: string,
): ReportsSWRKey => [reportProgressEndpoint(reportId), organizationId] as const;

async function fetchApiJson<T>([endpoint, organizationId]: ReportsSWRKey): Promise<T> {
  const response = await api.get<T>(endpoint, organizationId);

  if (response.status < 200 || response.status >= 300) {
    throw new Error(response.error ?? `Request failed with status ${response.status}`);
  }

  return (response.data ?? null) as T;
}

const resolveCreateStatus = (
  status: string | undefined,
): PentestReportStatus => {
  if (!status) {
    return 'provisioning';
  }

  return (allStatuses as readonly string[]).includes(status)
    ? (status as PentestReportStatus)
    : 'provisioning';
};

interface CreatePayload {
  targetUrl: string;
  repoUrl?: string;
  githubToken?: string;
  configYaml?: string;
  pipelineTesting?: boolean;
  testMode?: boolean;
  workspace?: string;
  additionalTargets?: string[];
  pushFindingsToGithub?: boolean;
  authenticatedTestingConsent?: boolean;
  authActiveMode?: boolean;
  auth?: GreyboxAuthConfig;
  acceptOverage?: boolean;
}

type CreateReportApiPayload = PentestCreateRequest;

interface UsePenetrationTestsReturn {
  reports: PentestRun[];
  isLoading: boolean;
  error: Error | undefined;
  mutate: () => Promise<PentestRun[] | undefined>;
  activeReports: PentestRun[];
  completedReports: PentestRun[];
}

interface UsePenetrationTestReturn {
  report: PentestRun | undefined;
  isLoading: boolean;
  error: Error | undefined;
  mutate: () => Promise<PentestRun | undefined>;
}

interface UsePenetrationTestProgressReturn {
  progress: PentestProgress | null | undefined;
  isLoading: boolean;
}

interface UseCreatePenetrationTestReturn {
  createReport: (payload: CreatePayload) => Promise<CreatePenetrationTestResponse>;
  isCreating: boolean;
  error: string | null;
  resetError: () => void;
}

export function usePenetrationTests(
  organizationId: string,
): UsePenetrationTestsReturn {
  const shouldFetchReports = Boolean(organizationId);
  const { data, error, mutate } = useSWR<PentestRun[]>(
    shouldFetchReports ? reportListKey(organizationId) : null,
    fetchApiJson,
    {
      refreshInterval: (latestReports?: PentestRun[]) => {
        if (!latestReports?.some(({ status }) => isReportInProgress(status))) {
          return 0;
        }

        return 4000;
      },
      revalidateOnFocus: true,
    },
  );

  const reports = useMemo(() => sortReportsByUpdatedAtDesc(data ?? []), [data]);
  const activeReports = useMemo(
    () => reports.filter(({ status }) => isReportInProgress(status)),
    [reports],
  );
  const completedReports = useMemo(
    () => reports.filter(({ status }) => !isReportInProgress(status)),
    [reports],
  );

  return {
    reports,
    isLoading: shouldFetchReports && data === undefined && !error,
    error: error as Error | undefined,
    mutate,
    activeReports,
    completedReports,
  };
}

export function usePenetrationTest(
  organizationId: string,
  reportId: string,
): UsePenetrationTestReturn {
  const shouldFetchReport = Boolean(organizationId && reportId);
  const { data, error, mutate } = useSWR<PentestRun>(
    shouldFetchReport ? reportKey(organizationId, reportId) : null,
    fetchApiJson,
    {
      refreshInterval: (latestReport?: PentestRun) => {
        if (!latestReport || !isReportInProgress(latestReport.status)) {
          return 0;
        }

        return 4000;
      },
      revalidateOnFocus: true,
    },
  );

  return {
    report: data,
    isLoading: shouldFetchReport && data === undefined && !error,
    error: error as Error | undefined,
    mutate,
  };
}

export function usePenetrationTestProgress(
  organizationId: string,
  reportId: string,
  status: PentestReportStatus | undefined,
) {
  const shouldFetch = Boolean(
    organizationId && reportId && status && isReportInProgress(status),
  );

  const { data } = useSWR<PentestProgress>(
    shouldFetch ? reportProgressKey(organizationId, reportId) : null,
    fetchApiJson,
    {
      refreshInterval: shouldFetch ? 4000 : 0,
      revalidateOnFocus: true,
    },
  );

  return {
    progress: data,
    isLoading: shouldFetch && data === undefined,
  } satisfies UsePenetrationTestProgressReturn;
}

export interface GithubRepo {
  id: number;
  name: string;
  fullName: string;
  private: boolean;
  htmlUrl: string;
}

interface GithubReposResponse {
  repos: GithubRepo[];
  connected: boolean;
}

export function useGithubRepos(organizationId: string): {
  repos: GithubRepo[];
  connected: boolean;
  isLoading: boolean;
  mutate: () => Promise<GithubReposResponse | undefined>;
} {
  const shouldFetch = Boolean(organizationId);
  const { data, mutate } = useSWR<GithubReposResponse>(
    shouldFetch ? githubReposKey(organizationId) : null,
    fetchApiJson,
  );

  return {
    repos: data?.repos ?? [],
    connected: data?.connected ?? false,
    isLoading: shouldFetch && data === undefined,
    mutate,
  };
}

/**
 * Submit a GitHub Personal Access Token to the API. Returns the parsed
 * response — `{ ok: true, login, repoCount }` on success or
 * `{ ok: false, error }` on failure (token rejected by GitHub, malformed,
 * etc). Doesn't throw on validation failures so the caller can show the
 * error inline.
 */
export async function getGithubAppInstallUrl(organizationId: string): Promise<string | null> {
  const response = await api.get<{ url: string }>(githubAppInstallUrlEndpoint, organizationId);
  if (response.status < 200 || response.status >= 300 || !response.data?.url) return null;
  return response.data.url;
}

export async function connectGithubViaPat(
  organizationId: string,
  token: string,
): Promise<{ ok: true; login: string; repoCount: number } | { ok: false; error: string }> {
  const response = await api.post<
    | { ok: true; login: string; repoCount: number }
    | { ok: false; error: string }
  >(githubPatEndpoint, { token }, organizationId);
  if (response.status < 200 || response.status >= 300 || !response.data) {
    return { ok: false, error: response.error ?? `Request failed with status ${response.status}` };
  }
  return response.data;
}

/**
 * Fetch findings for a scan. Returns flat array; UI groups by agent.
 * Polls at 8s while scan is still running so new findings appear live.
 */
export function useScanFindings(
  organizationId: string,
  reportId: string,
  inProgress: boolean,
): {
  findings: import('@/lib/security/penetration-tests-client').PentestFinding[];
  isLoading: boolean;
  error: Error | undefined;
} {
  const shouldFetch = Boolean(organizationId && reportId);
  const endpoint = `/v1/security-penetration-tests/${encodeURIComponent(reportId)}/findings`;
  const { data, error } = useSWR<{ findings: import('@/lib/security/penetration-tests-client').PentestFinding[] } | import('@/lib/security/penetration-tests-client').PentestFinding[]>(
    shouldFetch ? ([endpoint, organizationId] as const) : null,
    fetchApiJson,
    { refreshInterval: inProgress ? 8000 : 0, revalidateOnFocus: true },
  );
  // Matproof-api returns { findings: [...] }; tolerate both shapes
  const findings = Array.isArray(data) ? data : (data?.findings ?? []);
  return {
    findings,
    isLoading: shouldFetch && data === undefined && !error,
    error: error as Error | undefined,
  };
}

/**
 * ATT&CK kill-chain for a scenario run. Polls while the run is in progress so
 * the kill-chain populates live, then settles once it completes.
 */
export function useScenarioResults(
  organizationId: string,
  reportId: string,
  inProgress: boolean,
): {
  data: import('@/lib/security/penetration-tests-client').ScenarioResultsResponse | undefined;
  isLoading: boolean;
  error: Error | undefined;
} {
  const shouldFetch = Boolean(organizationId && reportId);
  const endpoint = `/v1/security-penetration-tests/${encodeURIComponent(reportId)}/scenario-results`;
  const { data, error } = useSWR<import('@/lib/security/penetration-tests-client').ScenarioResultsResponse>(
    shouldFetch ? ([endpoint, organizationId] as const) : null,
    fetchApiJson,
    { refreshInterval: inProgress ? 6000 : 0, revalidateOnFocus: true },
  );
  return {
    data,
    isLoading: shouldFetch && data === undefined && !error,
    error: error as Error | undefined,
  };
}

/**
 * Remediation verification: launch a focused engine retest of one finding.
 * The retest inherits target/repo from the parent run, runs only the
 * originating agent, and is always read-only. On completion the webhook
 * closes the linked compliance Finding + marks its Corrective Action
 * verified when the finding no longer reproduces. Retests don't consume
 * the billing quota — they verify a run that was already paid for.
 */
export function useVerifyFindingFix(organizationId: string): {
  verifyFix: (
    reportId: string,
    externalId: string,
    payload?: { auth?: GreyboxAuthConfig },
  ) => Promise<{ id: string }>;
  isVerifying: boolean;
} {
  const { mutate } = useSWRConfig();
  const [isVerifying, setIsVerifying] = useState(false);

  const verifyFix = useCallback(
    async (
      reportId: string,
      externalId: string,
      payload: { auth?: GreyboxAuthConfig } = {},
    ): Promise<{ id: string }> => {
      setIsVerifying(true);
      try {
        const response = await api.post<{ id?: string }>(
          `/v1/security-penetration-tests/${encodeURIComponent(reportId)}/findings/${encodeURIComponent(externalId)}/verify`,
          payload,
          organizationId,
        );
        if (response.status < 200 || response.status >= 300) {
          throw new Error(
            response.error ?? `Request failed with status ${response.status}`,
          );
        }
        const retestId = response.data?.id;
        if (!retestId) {
          throw new Error('Could not resolve retest run ID from response.');
        }
        void mutate(reportListKey(organizationId));
        return { id: retestId };
      } finally {
        setIsVerifying(false);
      }
    },
    [organizationId, mutate],
  );

  return { verifyFix, isVerifying };
}

export function useDeletePenetrationTest(organizationId: string): {
  deleteReport: (reportId: string) => Promise<void>;
  isDeleting: boolean;
} {
  const { mutate } = useSWRConfig();
  const [isDeleting, setIsDeleting] = useState(false);

  const deleteReport = useCallback(
    async (reportId: string): Promise<void> => {
      setIsDeleting(true);
      try {
        const response = await api.delete(
          `/v1/security-penetration-tests/${encodeURIComponent(reportId)}`,
          organizationId,
        );
        if (response.status < 200 || response.status >= 300) {
          throw new Error(response.error ?? `Request failed with status ${response.status}`);
        }
        await mutate(
          reportListKey(organizationId),
          (cur?: PentestRun[]) => (cur ?? []).filter((r) => r.id !== reportId),
          { revalidate: true },
        );
      } finally {
        setIsDeleting(false);
      }
    },
    [organizationId, mutate],
  );

  return { deleteReport, isDeleting };
}

export function useCreatePenetrationTest(
  organizationId: string,
): UseCreatePenetrationTestReturn {
  const { mutate } = useSWRConfig();
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const createReport = useCallback(
    async (payload: CreatePayload): Promise<CreatePenetrationTestResponse> => {
      if (inFlightRef.current) {
        throw new Error('A penetration test is already being created.');
      }
      inFlightRef.current = true;
      setIsCreating(true);
      setError(null);
      try {
        const response = await api.post<{
          id?: string;
          status?: PentestReportStatus;
        }>(
          reportListEndpoint,
          {
            targetUrl: payload.targetUrl,
            repoUrl: payload.repoUrl,
            githubToken: payload.githubToken,
            configYaml: payload.configYaml,
            pipelineTesting: payload.pipelineTesting,
            testMode: payload.testMode,
            workspace: payload.workspace,
            // Previously dropped here despite being collected by the form — now sent.
            additionalTargets: payload.additionalTargets,
            pushFindingsToGithub: payload.pushFindingsToGithub,
            // Grey-box authenticated testing (write-only credentials).
            authenticatedTestingConsent: payload.authenticatedTestingConsent,
            authActiveMode: payload.authActiveMode,
            auth: payload.auth,
          } satisfies CreateReportApiPayload,
          organizationId,
        );

        if (response.status < 200 || response.status >= 300) {
          throw new Error(response.error ?? `Request failed with status ${response.status}`);
        }

        const reportId = response.data?.id;
        if (!reportId) {
          throw new Error('Could not resolve report ID from create response.');
        }

        const billingRes = await api.post(
          '/v1/pentest-billing/charge',
          { runId: reportId, acceptOverage: payload.acceptOverage ?? false },
          organizationId,
        );
        if (billingRes.error) {
          throw new Error(billingRes.error);
        }

        const data: CreatePenetrationTestResponse = {
          id: reportId,
          status: response.data?.status,
        };

        const now = new Date().toISOString();
        const optimisticReport: PentestRun = {
          id: reportId,
          targetUrl: payload.targetUrl,
          repoUrl: payload.repoUrl ?? null,
          status: resolveCreateStatus(response.data?.status),
          testMode: payload.testMode ?? null,
          createdAt: now,
          updatedAt: now,
          error: null,
          failedReason: null,
          temporalUiUrl: null,
          webhookUrl: null,
        };

        setIsCreating(false);
        inFlightRef.current = false;
        try {
          await mutate(
            reportListKey(organizationId),
            (currentReports?: PentestRun[]) => {
              const nextReports = currentReports ?? [];
              const dedupedReports = nextReports.filter(({ id }) => id !== reportId);
              return sortReportsByUpdatedAtDesc([optimisticReport, ...dedupedReports]);
            },
            { revalidate: false },
          );
          await mutate(
            reportKey(organizationId, reportId),
            optimisticReport,
            { revalidate: false },
          );
        } catch (cacheMutationError) {
          console.error(
            'Created penetration test but failed to optimistically update report cache',
            cacheMutationError,
          );
        }
        void mutate(reportListKey(organizationId));
        void mutate(reportKey(organizationId, reportId));
        return data;
      } catch (reportError) {
        const message =
          reportError instanceof Error
            ? reportError.message
            : 'Failed to create report';
        setError(message);
        setIsCreating(false);
        inFlightRef.current = false;
        throw new Error(message);
      }
    },
    [organizationId, mutate],
  );

  return {
    createReport,
    isCreating,
    error,
    resetError: () => setError(null),
  };
}

export interface PentestBillingStatus {
  hasSubscription: boolean;
  status?: string;
  tier?: 'starter' | 'growth' | 'custom';
  includedRunsPerPeriod?: number;
  runsThisPeriod?: number;
  currentPeriodEnd?: string;
  overageAmount?: number | null;
  overageCurrency?: string | null;
}

export function usePentestBillingStatus(organizationId: string): {
  status: PentestBillingStatus | undefined;
  isLoading: boolean;
  mutate: () => Promise<PentestBillingStatus | undefined>;
} {
  const shouldFetch = Boolean(organizationId);
  const { data, error, mutate } = useSWR<PentestBillingStatus>(
    shouldFetch ? ([billingStatusEndpoint, organizationId] as const) : null,
    fetchApiJson,
    { revalidateOnFocus: true },
  );

  return {
    status: data,
    isLoading: shouldFetch && data === undefined && !error,
    mutate,
  };
}
