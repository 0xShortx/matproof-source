'use client';

import { api } from '@/lib/api-client';
import { useCallback, useState } from 'react';
import useSWR, { useSWRConfig } from 'swr';

export interface CloudAccount {
  id: string;
  provider: string;
  accountId: string;
  name: string | null;
  regions: string[];
  status: string;
  createdAt: string;
}

export interface CloudPostureScan {
  id: string;
  cloudAccountId: string;
  status: 'pending' | 'running' | 'success' | 'failed';
  startedAt: string | null;
  completedAt: string | null;
  errorMessage: string | null;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  passedCount: number;
  createdAt: string;
}

export interface CloudPostureFinding {
  id: string;
  checkId: string;
  title: string;
  description: string | null;
  severity: string;
  resourceType: string;
  resourceId: string;
  region: string | null;
  remediation: string | null;
  frameworks: { name: string; control: string }[] | null;
  status: string;
}

export type CloudProvider = 'aws' | 'azure' | 'gcp' | 'kubernetes' | 'm365';

export interface ConnectAccountInput {
  provider: CloudProvider;
  accountId: string;
  name?: string;
  regions?: string[];
  // Provider-specific keys (aws: accessKeyId/secretAccessKey/sessionToken;
  // azure: tenantId/clientId/clientSecret; gcp: serviceAccountKey).
  credentials: Record<string, string>;
}

const accountsKey = '/v1/cloud-posture/accounts';
const scansKey = '/v1/cloud-posture/scans';

/** Unwrap the ApiResponse envelope, surfacing API errors to SWR/callers. */
async function unwrap<T>(p: Promise<{ data?: T; error?: string }>): Promise<T> {
  const res = await p;
  if (res.error) throw new Error(res.error);
  return res.data as T;
}

type SWRKey = readonly [endpoint: string, organizationId: string];

export function useCloudAccounts(orgId: string) {
  const { data, isLoading, mutate } = useSWR(
    [accountsKey, orgId] as SWRKey,
    ([endpoint, org]: SWRKey) => unwrap(api.get<CloudAccount[]>(endpoint, org)),
  );
  return { accounts: data ?? [], isLoading, mutate };
}

export function useCloudPostureScans(orgId: string) {
  const { data, isLoading, mutate } = useSWR(
    [scansKey, orgId] as SWRKey,
    ([endpoint, org]: SWRKey) => unwrap(api.get<CloudPostureScan[]>(endpoint, org)),
    { refreshInterval: 15_000 }, // running scans land via webhook; poll to reflect
  );
  return { scans: data ?? [], isLoading, mutate };
}

export function useCloudPostureScan(orgId: string, scanId: string) {
  const { data, isLoading, mutate } = useSWR(
    [`${scansKey}/${scanId}`, orgId] as SWRKey,
    ([endpoint, org]: SWRKey) =>
      unwrap(
        api.get<CloudPostureScan & { findings: CloudPostureFinding[] }>(endpoint, org),
      ),
  );
  return { scan: data, isLoading, mutate };
}

export function useConnectAccount(orgId: string) {
  const { mutate } = useSWRConfig();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const connect = useCallback(
    async (input: ConnectAccountInput) => {
      setIsSubmitting(true);
      try {
        const account = await unwrap(
          api.post<CloudAccount>(accountsKey, input, orgId),
        );
        await mutate([accountsKey, orgId]);
        return account;
      } finally {
        setIsSubmitting(false);
      }
    },
    [orgId, mutate],
  );

  return { connect, isSubmitting };
}

export function useTriggerScan(orgId: string) {
  const { mutate } = useSWRConfig();
  const [isTriggering, setIsTriggering] = useState<string | null>(null);

  const trigger = useCallback(
    async (accountId: string) => {
      setIsTriggering(accountId);
      try {
        const res = await unwrap(
          api.post<{ id: string; status: string }>(
            `${accountsKey}/${accountId}/scan`,
            {},
            orgId,
          ),
        );
        await mutate([scansKey, orgId]);
        return res;
      } finally {
        setIsTriggering(null);
      }
    },
    [orgId, mutate],
  );

  return { trigger, isTriggering };
}
