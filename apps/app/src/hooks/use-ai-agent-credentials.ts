'use client';

import { api } from '@/lib/api-client';
import { useParams } from 'next/navigation';
import { useCallback } from 'react';
import useSWR from 'swr';

export interface AiAgentCredentialEntry {
  integrationId: string;
  label: string | null;
  updatedAt: string;
}

/**
 * Hook to list which AI Agent integrations have stored credentials for this org.
 * Returns metadata only (integration IDs + labels), never decrypted data.
 */
export function useAiAgentCredentials() {
  const params = useParams<{ orgId: string }>();
  const orgId = params?.orgId;

  const { data, error, isLoading, mutate } = useSWR<AiAgentCredentialEntry[]>(
    orgId ? ['ai-agent-credentials', orgId] : null,
    async () => {
      const response = await api.get<AiAgentCredentialEntry[]>(
        `/v1/integrations/ai-agent-credentials?organizationId=${orgId}`,
      );
      if (response.error) {
        throw new Error(response.error);
      }
      return response.data || [];
    },
    {
      revalidateOnFocus: false,
      dedupingInterval: 30000,
    },
  );

  return {
    credentials: data || [],
    isLoading,
    error: error?.message,
    refresh: mutate,
  };
}

/**
 * Hook for AI agent credential mutations (save/delete).
 */
export function useAiAgentCredentialMutations() {
  const params = useParams<{ orgId: string }>();
  const orgId = params?.orgId;

  const saveCredential = useCallback(
    async (
      integrationId: string,
      credentials: Record<string, string>,
      label?: string,
    ) => {
      if (!orgId) throw new Error('No organization ID');

      const response = await api.put(
        `/v1/integrations/ai-agent-credentials/${integrationId}?organizationId=${orgId}`,
        { credentials, label },
      );

      if (response.error) {
        throw new Error(response.error);
      }

      return response.data;
    },
    [orgId],
  );

  const deleteCredential = useCallback(
    async (integrationId: string) => {
      if (!orgId) throw new Error('No organization ID');

      const response = await api.delete(
        `/v1/integrations/ai-agent-credentials/${integrationId}?organizationId=${orgId}`,
      );

      if (response.error) {
        throw new Error(response.error);
      }

      return response.data;
    },
    [orgId],
  );

  return { saveCredential, deleteCredential };
}
