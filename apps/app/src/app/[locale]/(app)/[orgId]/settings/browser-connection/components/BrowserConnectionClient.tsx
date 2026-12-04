'use client';

import { apiClient } from '@/lib/api-client';
import { toBrowsableUrl } from '@/lib/browsable-url';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import { Globe, Loader2, MonitorSmartphone, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

interface ContextResponse {
  contextId: string;
  isNew: boolean;
}

interface SessionResponse {
  sessionId: string;
  liveViewUrl: string;
}

interface AuthStatusResponse {
  isLoggedIn: boolean;
  username?: string;
}

type Status = 'idle' | 'loading' | 'session-active' | 'checking';

interface BrowserConnectionClientProps {
  organizationId: string;
}

export function BrowserConnectionClient({ organizationId }: BrowserConnectionClientProps) {
  const t = useTranslations('settings');
  const tc = useTranslations('common');
  const [status, setStatus] = useState<Status>('idle');
  const [hasContext, setHasContext] = useState(false);
  const [contextId, setContextId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [liveViewUrl, setLiveViewUrl] = useState<string | null>(null);
  const [urlToCheck, setUrlToCheck] = useState('https://github.com');
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Check if org has a browser context
  const checkContextStatus = useCallback(async () => {
    try {
      const res = await apiClient.get<{ hasContext: boolean; contextId?: string }>(
        '/v1/browserbase/org-context',
        organizationId,
      );
      if (res.data) {
        setHasContext(res.data.hasContext);
        setContextId(res.data.contextId || null);
      }
    } catch {
      // Ignore
    }
  }, [organizationId]);

  useEffect(() => {
    checkContextStatus();
  }, [checkContextStatus]);

  const handleStartSession = async () => {
    let startedSessionId: string | null = null;
    try {
      const target = toBrowsableUrl(urlToCheck);
      if (!target) {
        throw new Error(
          'Enter a website address like console.hetzner.cloud or https://console.hetzner.cloud',
        );
      }

      setError(null);
      setStatus('loading');

      // Deliberately the SHARED organisation context, not a per-connect one.
      // This screen only checks whether a login works — it never saves a
      // connection — so a fresh context here would be orphaned on every use, each
      // one holding a live vendor session. The task-level connect flow is the one
      // that binds a context to a connection, so per-connect isolation belongs
      // there. revokeContextIfUnshared() refuses to delete this context for the
      // same reason: other vendors may still be living in it.
      const contextRes = await apiClient.post<ContextResponse>(
        '/v1/browserbase/org-context',
        {},
        organizationId,
      );
      if (contextRes.error || !contextRes.data) {
        throw new Error(contextRes.error || 'Failed to create context');
      }
      setContextId(contextRes.data.contextId);
      setHasContext(true);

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

      // Navigate to the URL. Result checked deliberately: apiClient returns
      // {data, error} without throwing, so an unchecked call left the live view
      // on about:blank with no error and orphaned a RUNNING session, because the
      // cleanup below is gated on navigation being known to have failed.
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

      setStatus('session-active');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start session');
      setSessionId(null);
      setLiveViewUrl(null);
      setStatus('idle');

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
  };

  const handleCheckAuth = async () => {
    if (!sessionId) return;

    try {
      setError(null);
      setStatus('checking');

      const res = await apiClient.post<AuthStatusResponse>(
        '/v1/browserbase/check-auth',
        { sessionId, url: toBrowsableUrl(urlToCheck) ?? urlToCheck },
        organizationId,
      );
      if (res.error || !res.data) {
        throw new Error(res.error || 'Failed to check auth');
      }

      setAuthStatus(res.data);

      // Close the session after checking
      await apiClient.post('/v1/browserbase/session/close', { sessionId }, organizationId);
      setSessionId(null);
      setLiveViewUrl(null);
      setStatus('idle');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to check auth');
      setStatus('session-active');
    }
  };

  const handleCloseSession = async () => {
    if (sessionId) {
      try {
        await apiClient.post('/v1/browserbase/session/close', { sessionId }, organizationId);
      } catch {
        // Ignore
      }
    }
    setSessionId(null);
    setLiveViewUrl(null);
    setStatus('idle');
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Status Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-muted p-2">
                <MonitorSmartphone className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <CardTitle className="text-base">{t('browserSession')}</CardTitle>
                <CardDescription>
                  {hasContext ? t('browserContextConfigured') : t('noBrowserContextYet')}
                </CardDescription>
              </div>
            </div>
            <Badge variant={hasContext ? 'default' : 'secondary'}>
              {hasContext ? t('connected') : t('notConnected')}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {error && <p className="mb-4 text-sm text-destructive">{error}</p>}

          {status === 'idle' && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="url">{t('websiteUrl')}</Label>
                <div className="flex gap-2">
                  <Input
                    id="url"
                    placeholder="https://github.com"
                    value={urlToCheck}
                    onChange={(e) => setUrlToCheck(e.target.value)}
                    className="flex-1"
                  />
                  <Button onClick={handleStartSession} disabled={!urlToCheck}>
                    <Globe className="mr-2 h-4 w-4" />
                    {hasContext ? t('openBrowser') : t('connectBrowser')}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">{t('browserSessionDescription')}</p>
              </div>

              {authStatus && (
                <div className="rounded-lg border bg-muted/50 p-4">
                  <div className="flex items-center gap-2">
                    <div
                      className={`h-2 w-2 rounded-full ${
                        authStatus.isLoggedIn ? 'bg-green-500' : 'bg-yellow-500'
                      }`}
                    />
                    <span className="text-sm font-medium">
                      {authStatus.isLoggedIn
                        ? authStatus.username
                          ? t('loggedInAs', { username: authStatus.username })
                          : t('loggedIn')
                        : t('notLoggedIn')}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {status === 'loading' && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t('startingBrowserSession')}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Live View */}
      {(status === 'session-active' || status === 'checking') && liveViewUrl && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">{t('browserSession')}</CardTitle>
                <CardDescription>{t('loginToWebsites')}</CardDescription>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCheckAuth}
                  disabled={status === 'checking'}
                >
                  {status === 'checking' ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {t('checking')}
                    </>
                  ) : (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4" />
                      {t('checkAndSave')}
                    </>
                  )}
                </Button>
                <Button variant="ghost" size="sm" onClick={handleCloseSession}>
                  {tc('cancel')}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-lg border">
              <iframe
                src={liveViewUrl}
                className="h-[600px] w-full"
                sandbox="allow-same-origin allow-scripts allow-forms allow-popups"
                allow="clipboard-read; clipboard-write"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Instructions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('howItWorks')}</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="list-inside list-decimal space-y-2 text-sm text-muted-foreground">
            <li>
              <strong className="text-foreground">{t('createServiceAccount')}</strong> -{' '}
              {t('createServiceAccountDescription')}
            </li>
            <li>
              <strong className="text-foreground">{t('authenticateOnce')}</strong> -{' '}
              {t('authenticateOnceDescription')}
            </li>
            <li>
              <strong className="text-foreground">{t('sessionIsShared')}</strong> -{' '}
              {t('sessionIsSharedDescription')}
            </li>
            <li>
              <strong className="text-foreground">{t('reAuthenticateWhenNeeded')}</strong> -{' '}
              {t('reAuthenticateWhenNeededDescription')}
            </li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
