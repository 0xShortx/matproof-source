'use client';

import { apiClient } from '@/lib/api-client';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

export interface BrowserConnection {
  id: string;
  hostname: string;
  loginIdentity: string;
  displayName: string;
  identifierLabel?: string | null;
  status: 'unverified' | 'verified' | 'needs_reauth' | 'blocked';
  lastVerifiedAt?: string | null;
  lastSignInOutcome?: string | null;
  lastSignInDetail?: string | null;
  lastSignInAt?: string | null;
  blockedReason?: string | null;
}

interface UseBrowserConnectionsOptions {
  organizationId: string;
}

/**
 * Vendor connections: signed-in browser sessions an automation can run through,
 * so it can capture evidence from behind a login.
 *
 * The session itself lives in the Browserbase context — this only ever handles
 * its identifier and status. No password or TOTP seed passes through here, and
 * none is stored server-side either; a lapsed session is repaired by signing in
 * again through the live browser.
 */
export function useBrowserConnections({ organizationId }: UseBrowserConnectionsOptions) {
  const [connections, setConnections] = useState<BrowserConnection[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const fetchConnections = useCallback(async () => {
    try {
      const res = await apiClient.get<BrowserConnection[]>(
        '/v1/browser-connections',
        organizationId,
      );
      if (res.data) setConnections(res.data);
    } catch {
      // A missing connection list must not break the automation UI around it.
    } finally {
      setIsLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    void fetchConnections();
  }, [fetchConnections]);

  /**
   * Registers the signed-in browser context as a reusable connection.
   *
   * Idempotent per (organization, hostname, login identity): reconnecting an
   * account already registered repoints it at the new session rather than
   * creating a duplicate, so automations bound to it keep working.
   */
  const saveConnection = useCallback(
    async (input: {
      url: string;
      contextId: string;
      loginIdentity?: string;
      displayName?: string;
    }) => {
      setIsSaving(true);
      try {
        const res = await apiClient.post<BrowserConnection>(
          '/v1/browser-connections',
          input,
          organizationId,
        );
        await fetchConnections();
        return res.data ?? null;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Could not save the connection');
        return null;
      } finally {
        setIsSaving(false);
      }
    },
    [organizationId, fetchConnections],
  );

  const deleteConnection = useCallback(
    async (id: string) => {
      try {
        await apiClient.delete(`/v1/browser-connections/${id}`, organizationId);
        await fetchConnections();
        return true;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Could not remove the connection');
        return false;
      }
    },
    [organizationId, fetchConnections],
  );

  return {
    connections,
    isLoading,
    isSaving,
    refresh: fetchConnections,
    saveConnection,
    deleteConnection,
  };
}
