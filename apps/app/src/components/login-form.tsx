'use client';

import { GithubSignIn } from '@/components/github-sign-in';
import { GoogleSignIn } from '@/components/google-sign-in';
import { MagicLinkSignIn } from '@/components/magic-link';
import { MicrosoftSignIn } from '@/components/microsoft-sign-in';
import { rememberSignupFramework } from '@/lib/signup-intent';
import { Button } from '@matproof/ui/button';
import { Card, CardContent, CardDescription, CardTitle } from '@matproof/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@matproof/ui/collapsible';
import { CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

interface LoginFormProps {
  inviteCode?: string;
  redirectTo?: string;
  showGoogle: boolean;
  showGithub: boolean;
  showMicrosoft: boolean;
  defaultEmail?: string;
  framework?: string;
}

export function LoginForm({
  inviteCode,
  redirectTo,
  showGoogle,
  showGithub,
  showMicrosoft,
  defaultEmail,
  framework,
}: LoginFormProps) {
  const t = useTranslations('auth');
  const [isOptionsOpen, setIsOptionsOpen] = useState(false);
  const [magicLinkState, setMagicLinkState] = useState({ sent: false, email: '' });

  useEffect(() => {
    if (framework) rememberSignupFramework(framework);
  }, [framework]);

  // The ?email= prefill is already in the form (defaultEmail). Remove it from
  // the address bar so it does not stay in history, analytics or shared links.
  // Locale path and the other params stay.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('email')) return;
    url.searchParams.delete('email');
    window.history.replaceState(window.history.state, '', url.toString());
  }, []);

  const handleMagicLinkSent = (email: string) => {
    setMagicLinkState({ sent: true, email });
  };

  if (magicLinkState.sent) {
    return (
      <Card className="w-full max-w-md">
        <CardContent className="flex flex-col items-center justify-center text-center space-y-6 py-16 px-6">
          <CheckCircle2 className="h-16 w-16 text-primary" />
          <div className="space-y-2">
            <CardTitle className="text-2xl font-semibold text-card-foreground">
              {t('magicLinkSent')}
            </CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              {t('checkInbox', { email: magicLinkState.email })}
            </CardDescription>
            <p className="text-xs text-muted-foreground/70">
              {t('checkSpam')}
            </p>
          </div>
          <Button variant="link" onClick={() => setMagicLinkState({ sent: false, email: '' })}>
            {t('useAnotherMethod')}
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Work-account sign-in is always visible: it skips the round trip to the
  // inbox, and most buyers sit on Google Workspace or Microsoft 365. Hiding it
  // under "More options" whenever matproof.com prefilled an email meant
  // website visitors never saw it. The magic link stays right below,
  // prefilled with that email.
  const workAccountOptions = [
    showGoogle && <GoogleSignIn key="google" inviteCode={inviteCode} redirectTo={redirectTo} />,
    showMicrosoft && (
      <MicrosoftSignIn key="microsoft" inviteCode={inviteCode} redirectTo={redirectTo} />
    ),
  ].filter(Boolean);

  const magicLinkOption = (
    <MagicLinkSignIn
      key="magic"
      inviteCode={inviteCode}
      redirectTo={redirectTo}
      defaultEmail={defaultEmail}
      onMagicLinkSubmit={handleMagicLinkSent}
    />
  );

  const moreOptionsList = [];
  if (showGithub) {
    moreOptionsList.push(
      <GithubSignIn key="github" inviteCode={inviteCode} redirectTo={redirectTo} />,
    );
  }

  return (
    <div className="space-y-4">
      {workAccountOptions.length > 0 && (
        <>
          <div className="space-y-3">{workAccountOptions}</div>
          <div className="relative flex items-center justify-center py-1">
            <span className="absolute inset-x-0 top-1/2 border-t" />
            <span className="relative bg-background px-3 text-xs uppercase text-muted-foreground">
              {t('or')}
            </span>
          </div>
        </>
      )}
      {magicLinkOption}

      {moreOptionsList.length > 0 && (
        <Collapsible open={isOptionsOpen} onOpenChange={setIsOptionsOpen} className="w-full">
          <div className="relative flex items-center justify-center py-2">
            <div className="absolute inset-x-0 top-1/2 flex items-center">
              <span className="w-full border-t" />
            </div>
            <CollapsibleTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="relative px-4 text-sm text-muted-foreground bg-background hover:bg-muted"
              >
                {t('moreOptions')}
                {isOptionsOpen ? (
                  <ChevronUp className="ml-1 h-4 w-4 transition-transform duration-200" />
                ) : (
                  <ChevronDown className="ml-1 h-4 w-4 transition-transform duration-200" />
                )}
              </Button>
            </CollapsibleTrigger>
          </div>

          <CollapsibleContent className="space-y-4 pt-4 data-[state=open]:animate-in data-[state=open]:slide-in-from-top-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95">
            {moreOptionsList}
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}
