'use client';

import { api } from '@/lib/api-client';
import { useCallback } from 'react';
import useSWR, { useSWRConfig } from 'swr';

const targetsEndpoint = '/v1/security-penetration-tests/targets';

export interface TargetAuthorization {
  id: string;
  domain: string;
  verified: boolean;
  verifiedMethod: string | null;
  verifiedAt: number | null;
  createdAt: number;
}

export interface TargetAuthorizationWithInstructions {
  id: string;
  domain: string;
  verified: boolean;
  verifiedMethod: string | null;
  verifyToken: string;
  instructions: {
    dns_txt: { record: string; type: string; value: string };
    http_file: { url: string; content: string };
  };
}

type SWRKey = readonly [string, string];

async function fetcher<T>([endpoint, orgId]: SWRKey): Promise<T> {
  const r = await api.get<T>(endpoint, orgId);
  if (r.status >= 400) throw new Error(r.error ?? String(r.status));
  return r.data as T;
}

export function useTargets(organizationId: string) {
  const key: SWRKey = [targetsEndpoint, organizationId];
  const { data, error, isLoading, mutate } = useSWR<{ authorizations: TargetAuthorization[] } | TargetAuthorization[]>(
    key,
    fetcher,
  );
  // Backend returns { authorizations: [...] } from listTargets, but
  // service returns the array directly — handle both shapes
  const authorizations = Array.isArray(data) ? data : (data?.authorizations ?? []);
  return { targets: authorizations, error, isLoading, refresh: () => mutate() };
}

export function useCreateTarget(organizationId: string) {
  const { mutate } = useSWRConfig();
  return useCallback(
    async (domain: string): Promise<TargetAuthorizationWithInstructions> => {
      const r = await api.post<TargetAuthorizationWithInstructions>(
        targetsEndpoint,
        { domain },
        organizationId,
      );
      if (r.status >= 400) throw new Error(r.error ?? String(r.status));
      mutate([targetsEndpoint, organizationId]);
      if (!r.data) throw new Error("empty response"); return r.data;
    },
    [organizationId, mutate],
  );
}

export function useVerifyTarget(organizationId: string) {
  const { mutate } = useSWRConfig();
  return useCallback(
    async (
      domain: string,
    ): Promise<{ verified: boolean; method?: string | null; error?: string }> => {
      const r = await api.post<{ verified: boolean; method?: string | null; error?: string }>(
        `${targetsEndpoint}/${encodeURIComponent(domain)}/verify`,
        {},
        organizationId,
      );
      if (r.status >= 400 && r.status !== 400) throw new Error(r.error ?? String(r.status));
      mutate([targetsEndpoint, organizationId]);
      return r.data ?? { verified: false };
    },
    [organizationId, mutate],
  );
}
