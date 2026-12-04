'use client';

import { apiClient } from '@/lib/api-client';
import { toBrowsableUrl } from '@/lib/browsable-url';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import type {
  AuthStatusResponse,
  BrowserContextStatus,
  ContextResponse,
  SessionResponse,
} from './types';

interface UseBrowserContextOptions {
  organizationId: string;
}

export function useBrowserContext({ organizationId }: UseBrowserContextOptions) {
  const [status, setStatus] = useState<BrowserContextStatus>('loading');
  const [contextId, setContextId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [liveViewUrl, setLiveViewUrl] = useState<string | null>(null);
  const [isStartingAuth, setIsStartingAuth] = useState(false);
  const [showAuthFlow, setShowAuthFlow] = useState(false);

  const checkContextStatus = useCallback(async () => {
    try {
      const res = await apiClient.get<{ hasContext: boolean; contextId?: string }>(
        '/v1/browserbase/org-context',
        organizationId,
      );
      if (res.data) {
        if (res.data.hasContext && res.data.contextId) {
          setContextId(res.data.contextId);
          setStatus('has-context');
        } else {
          setStatus('no-context');
        }
      }
    } catch {
      setStatus('no-context');
    }
  }, [organizationId]);

  const startAuth = useCallback(
    async (url: string) => {
      let startedSessionId: string | null = null;
      try {
        setIsStartingAuth(true);

        // Coerce before spending a session on it: the API validates with
        // `new URL()`, so a bare hostname is rejected — and a rejected navigate
        // still leaves a paid Browserbase session running.
        const target = toBrowsableUrl(url);
        if (!target) {
          throw new Error(
            'Enter a website address like console.hetzner.cloud or https://console.hetzner.cloud',
          );
        }

        // A dedicated context per connect attempt, not the shared org one.
        // One jar for the whole organisation meant a vendor could not be revoked
        // without signing the customer out of every other vendor, and two
        // identities on the same host could not both hold a session — the second
        // sign-in silently invalidated the first while it still read `verified`.
        const contextRes = await apiClient.post<ContextResponse>(
          '/v1/browserbase/connect-context',
          {},
          organizationId,
        );
        if (contextRes.error || !contextRes.data) {
          throw new Error(contextRes.error || 'Failed to create context');
        }
        setContextId(contextRes.data.contextId);

        // Create session
        const sessionRes = await apiClient.post<SessionResponse>(
          '/v1/browserbase/session',
          { contextId: contextRes.data.contextId },
          organizationId,
        );
        if (sessionRes.error || !sessionRes.data) {
          throw new Error(sessionRes.error || 'Failed to create session');
        }
        startedSessionId = sessionRes.data.sessionId;
        setSessionId(startedSessionId);
        setLiveViewUrl(sessionRes.data.liveViewUrl);

        // Navigate to the URL.
        //
        // This result MUST be checked. apiClient returns {data, error} and does
        // not throw, so an unchecked call swallowed the failure: the live view
        // opened on about:blank with no error shown, and the "if navigation
        // failed, close the session" cleanup below could never fire — leaking a
        // RUNNING session that then blocked the next attempt, because the
        // Browserbase project's concurrency is 1.
        const navRes = await apiClient.post<{ success: boolean; error?: string }>(
          '/v1/browserbase/navigate',
          { sessionId: startedSessionId, url: target },
          organizationId,
        );
        // Two failure channels, both required. A transport/HTTP failure lands in
        // navRes.error; a navigation that failed inside the browser comes back
        // as HTTP 201 with { success: false, error } in the body. Checking only
        // the former is how "Unsupported model" surfaced as a live browser
        // sitting on about:blank with the URL bar waiting for the user to type
        // the address themselves.
        if (navRes.error) {
          throw new Error(navRes.error);
        }
        if (navRes.data && navRes.data.success === false) {
          throw new Error(navRes.data.error || 'Could not open that page');
        }

        setShowAuthFlow(true);
        setIsStartingAuth(false);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to start authentication');
        setShowAuthFlow(false);
        setLiveViewUrl(null);
        setSessionId(null);
        setIsStartingAuth(false);

        // If we created a session but navigation failed, close it to avoid orphaned sessions
        if (startedSessionId) {
          try {
            await apiClient.post(
              '/v1/browserbase/session/close',
              { sessionId: startedSessionId },
              organizationId,
            );
          } catch {
            // Ignore cleanup errors (don't mask original error)
          }
        }
      }
    },
    [organizationId],
  );

  const checkAuth = useCallback(
    async (url: string) => {
      if (!sessionId) return;

      try {
        setStatus('checking');

        // check-auth carries the same @IsSafeUrl DTO as navigate, so the same
        // coercion is required or a bare hostname 400s here too.
        const target = toBrowsableUrl(url) ?? url;

        const res = await apiClient.post<AuthStatusResponse>(
          '/v1/browserbase/check-auth',
          { sessionId, url: target },
          organizationId,
        );

        // Close session
        await apiClient.post('/v1/browserbase/session/close', { sessionId }, organizationId);
        setSessionId(null);
        setLiveViewUrl(null);
        setShowAuthFlow(false);

        // A request-level failure must not be reported as "not logged in".
        // Reaching the else branch below on res.error told the user their
        // sign-in had failed when in fact the check never ran — the most
        // misleading outcome available, since it sends them to re-enter
        // credentials that were fine.
        if (res.error) {
          throw new Error(res.error);
        }

        if (res.data?.isLoggedIn) {
          toast.success(
            res.data.username ? `Authenticated as ${res.data.username}` : 'Authentication saved',
          );
          setStatus('has-context');
        } else {
          toast.error('Not logged in. Please try again.');
          setStatus('has-context');
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to check auth');
        setStatus('has-context');
      }
    },
    [sessionId, organizationId],
  );

  const cancelAuth = useCallback(async () => {
    if (sessionId) {
      try {
        await apiClient.post('/v1/browserbase/session/close', { sessionId }, organizationId);
      } catch {
        // Ignore
      }
    }
    setSessionId(null);
    setLiveViewUrl(null);
    setShowAuthFlow(false);
    setStatus(contextId ? 'has-context' : 'no-context');
  }, [sessionId, contextId, organizationId]);

  return {
    status,
    contextId,
    sessionId,
    liveViewUrl,
    isStartingAuth,
    showAuthFlow,
    checkContextStatus,
    startAuth,
    checkAuth,
    cancelAuth,
  };
}
