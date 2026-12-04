'use client';

import { authClient } from '@/app/lib/auth-client';
import { Button } from '@matproof/ui/button';
import { Icons } from '@matproof/ui/icons';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

export function GoogleSignIn({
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

    console.log('******* redirectTo', redirectTo.toString());

    await authClient.signIn.social({
      provider: 'google',
      callbackURL: redirectTo.toString(),
    });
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
          <Icons.Google className="h-4 w-4" />
          {t('continueWithGoogle')}
        </>
      )}
    </Button>
  );
}
