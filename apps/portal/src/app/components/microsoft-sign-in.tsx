'use client';

import { authClient } from '@/app/lib/auth-client';
import { Button } from '@matproof/ui/button';
import { Icons } from '@matproof/ui/icons';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';

export function MicrosoftSignIn({
  inviteCode,
  searchParams,
}: {
  inviteCode?: string;
  searchParams?: URLSearchParams;
}) {
  const t = useTranslations('auth');
  const [isLoading, setLoading] = useState(false);

  const handleSignIn = async () => {
    setLoading(true);

    try {
      // Build the callback URL with search params. Preserve the current
      // pathname so device-agent pairing (and any future flow that needs
      // to come back to the same page after OAuth) lands where it started.
      const baseURL = window.location.origin;
      const path = inviteCode
        ? `/invite/${inviteCode}`
        : window.location.pathname || '/';
      const redirectTo = new URL(path, baseURL);

      // Append all search params if they exist
      if (searchParams) {
        searchParams.forEach((value, key) => {
          redirectTo.searchParams.append(key, value);
        });
      }

      await authClient.signIn.social({
        provider: 'microsoft',
        callbackURL: redirectTo.toString(),
      });
    } catch (error) {
      setLoading(false);

      console.error('[Microsoft Sign-In] Authentication failed:', {
        error,
        message: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      });

      // Show specific error messages based on error type
      if (error instanceof Error) {
        if (error.message.includes('redirect_uri_mismatch')) {
          toast.error(t('configError'), {
            description: t('redirectUriMismatch'),
          });
        } else if (error.message.includes('invalid_client')) {
          toast.error(t('invalidCredentials'), {
            description: t('invalidOAuthCredentials'),
          });
        } else if (error.message.includes('account_not_linked')) {
          toast.error(t('accountLinkingFailed'), {
            description: t('unableToLinkAccount'),
          });
          console.warn(
            '[Microsoft Sign-In] account_not_linked error occurred despite auto-linking being enabled. Check account linking configuration.',
          );
        } else if (error.message.includes('network') || error.message.includes('fetch')) {
          toast.error(t('networkError'), {
            description: t('checkConnection'),
          });
        } else {
          toast.error(t('signInFailed'), {
            description: error.message || t('unexpectedErrorRetry'),
          });
        }
      } else {
        toast.error(t('failedMicrosoftSignIn'), {
          description: t('unexpectedErrorRetry'),
        });
      }
    }
  };

  return (
    <Button
      onClick={handleSignIn}
      className="w-full h-11 font-medium"
      variant="outline"
      disabled={isLoading}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <>
          <Icons.Microsoft className="h-4 w-4" />
          {t('continueWithMicrosoft')}
        </>
      )}
    </Button>
  );
}
