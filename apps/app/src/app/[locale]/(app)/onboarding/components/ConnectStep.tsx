'use client';

import type { IdentityProvider } from '@/app/[locale]/(app)/setup/lib/types';
import { ConnectIntegrationDialog } from '@/components/integrations/ConnectIntegrationDialog';
import {
  useIntegrationConnections,
  useIntegrationMutations,
  useIntegrationProviders,
  type IntegrationProvider,
} from '@/hooks/use-integration-platform';
import { trackEvent } from '@/utils/tracking';
import { Button } from '@matproof/ui/button';
import { CheckCircle2, Loader2, Lock, Timer } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

/** Shown when the user signs in with something other than Google / Microsoft. */
const OTHER_PROVIDER_SLUGS = ['entra-id', 'github', 'aws', 'okta', 'jumpcloud'] as const;
const IDENTITY_PROVIDER_SLUGS = ['google-workspace', 'microsoft-365'] as const;

const FALLBACK_NAMES: Record<string, string> = {
  'google-workspace': 'Google Workspace',
  'microsoft-365': 'Microsoft 365',
  'entra-id': 'Microsoft Entra ID',
  github: 'GitHub',
  aws: 'AWS',
  okta: 'Okta',
  jumpcloud: 'JumpCloud',
};

/** The URL the OAuth callback returns to: this onboarding page, with a marker. */
export function buildConnectReturnUrl(): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('connect', '1');
  return url.toString();
}

interface ConnectStepProps {
  preferredProvider: IdentityProvider;
  /** A connection exists (or was just made); go on to the results. */
  onConnected: (providerSlug: string) => void;
  onSkip: () => void;
}

export function ConnectStep({ preferredProvider, onConnected, onSkip }: ConnectStepProps) {
  const { providers } = useIntegrationProviders(true);
  const { connections, refresh } = useIntegrationConnections();
  const { startOAuth } = useIntegrationMutations();

  const [showAll, setShowAll] = useState(preferredProvider === 'other');
  const [startingSlug, setStartingSlug] = useState<string | null>(null);
  const [dialogProvider, setDialogProvider] = useState<IntegrationProvider | null>(null);

  const providerBySlug = new Map((providers ?? []).map((p) => [p.id, p]));
  const activeConnection = connections.find((c) => c.status === 'active');

  const nameOf = (slug: string) => providerBySlug.get(slug)?.name ?? FALLBACK_NAMES[slug] ?? slug;
  const logoOf = (slug: string) => providerBySlug.get(slug)?.logoUrl;

  const connect = async (slug: string) => {
    const provider = providerBySlug.get(slug);
    // Credential-based providers (AWS, Okta, JumpCloud) use the same dialog as
    // the integrations page. OAuth providers leave the page and come back.
    if (provider && provider.authType !== 'oauth2') {
      setDialogProvider(provider);
      return;
    }
    setStartingSlug(slug);
    try {
      const result = await startOAuth(slug, buildConnectReturnUrl());
      if (result.authorizationUrl) {
        window.location.href = result.authorizationUrl;
        return;
      }
      toast.error(result.error || 'Could not start the connection. Please try again.');
    } catch {
      toast.error('Could not start the connection. Please try again.');
    }
    setStartingSlug(null);
  };

  if (activeConnection) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-3 rounded-lg border p-4">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-primary" />
          <div className="flex-1">
            <p className="font-medium">{nameOf(activeConnection.providerSlug)} is connected</p>
            <p className="text-sm text-muted-foreground">Your first checks are running.</p>
          </div>
        </div>
        {/* Microsoft 365 reads Secure Score. Entra ID adds per-user MFA,
            admin roles and conditional access, with the scopes it already has. */}
        {activeConnection.providerSlug === 'microsoft-365' &&
          !connections.some((c) => c.providerSlug === 'entra-id' && c.status === 'active') && (
            <div className="flex items-center gap-3 rounded-lg border border-dashed p-4">
              <div className="flex-1">
                <p className="font-medium">Add Microsoft Entra ID</p>
                <p className="text-sm text-muted-foreground">
                  Checks MFA per user, admin roles and conditional access. Read-only.
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => connect('entra-id')}
                disabled={startingSlug !== null}
                data-testid="onboarding-connect-entra"
              >
                {startingSlug === 'entra-id' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Connect
              </Button>
            </div>
          )}
        <div className="flex justify-end">
          <Button onClick={() => onConnected(activeConnection.providerSlug)}>See results</Button>
        </div>
      </div>
    );
  }

  const primarySlug = preferredProvider !== 'other' ? preferredProvider : null;
  const listSlugs: string[] = primarySlug
    ? [
        ...IDENTITY_PROVIDER_SLUGS.filter((s) => s !== primarySlug),
        ...OTHER_PROVIDER_SLUGS,
      ]
    : [...OTHER_PROVIDER_SLUGS, ...IDENTITY_PROVIDER_SLUGS];

  return (
    <div className="flex flex-col gap-6">
      {primarySlug && (
        <div className="flex flex-col gap-4 rounded-lg border p-6">
          <div className="flex items-center gap-3">
            {logoOf(primarySlug) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoOf(primarySlug)} alt="" className="h-10 w-10 rounded" />
            )}
            <p className="text-lg font-semibold">{nameOf(primarySlug)}</p>
          </div>
          <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
            <li className="flex items-center gap-2">
              <Lock className="h-4 w-4" /> Read-only access. We never change your settings.
            </li>
            <li className="flex items-center gap-2">
              <Timer className="h-4 w-4" /> About one minute. Checks start right after.
            </li>
          </ul>
          <Button
            size="lg"
            className="w-full"
            onClick={() => connect(primarySlug)}
            disabled={startingSlug !== null}
            data-testid="onboarding-connect-primary"
          >
            {startingSlug === primarySlug && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Connect {nameOf(primarySlug)}
          </Button>
          {!showAll && (
            <button
              type="button"
              className="self-start text-sm text-muted-foreground underline-offset-4 hover:underline"
              onClick={() => setShowAll(true)}
            >
              Use a different system
            </button>
          )}
        </div>
      )}

      {showAll && (
        <div className="flex flex-col gap-2">
          {!primarySlug && (
            <p className="text-sm text-muted-foreground">
              Connect one system to see your first results. You can add more later.
            </p>
          )}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {listSlugs.map((slug) => (
              <button
                key={slug}
                type="button"
                onClick={() => connect(slug)}
                disabled={startingSlug !== null}
                className="flex items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted disabled:opacity-60"
              >
                {logoOf(slug) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoOf(slug)} alt="" className="h-7 w-7 rounded" />
                )}
                <span className="flex-1 font-medium">{nameOf(slug)}</span>
                {startingSlug === slug && <Loader2 className="h-4 w-4 animate-spin" />}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <Button
          type="button"
          variant="secondary"
          onClick={onSkip}
          data-testid="onboarding-connect-skip"
        >
          Skip, start without a connection
        </Button>
      </div>

      {dialogProvider && (
        <ConnectIntegrationDialog
          open={!!dialogProvider}
          onOpenChange={(open) => {
            if (!open) setDialogProvider(null);
          }}
          integrationId={dialogProvider.id}
          integrationName={dialogProvider.name}
          integrationLogoUrl={dialogProvider.logoUrl}
          onConnected={() => {
            const slug = dialogProvider.id;
            // OAuth connects are tracked on return (PostPaymentOnboarding).
            trackEvent('integration_connected', {
              event_category: 'onboarding',
              provider: slug,
              source: 'onboarding',
            });
            setDialogProvider(null);
            refresh();
            onConnected(slug);
          }}
        />
      )}
    </div>
  );
}
