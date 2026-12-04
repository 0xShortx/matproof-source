import { LoginForm } from '@/components/login-form';
import { Link } from '@/i18n/navigation';
import { redirect } from 'next/navigation';
import { env } from '@/env.mjs';
import { auth } from '@/utils/auth';
import { getSafeRedirectPath } from '@/utils/auth-callback';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@matproof/ui/card';
import { Icons } from '@matproof/ui/icons';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { getTranslations } from 'next-intl/server';

import { isFrameworkSlug } from '@/lib/signup-intent';
export const metadata: Metadata = {
  title: 'Login | Matproof',
};

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    inviteCode?: string;
    redirectTo?: string;
    ref?: string;
    src?: string;
    p?: string;
    product?: string;
    tier?: string;
    email?: string;
    framework?: string;
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
    utm_content?: string;
    utm_term?: string;
  }>;
}) {
  const { locale } = await params;
  const sp = await searchParams;
  const { inviteCode, redirectTo } = sp;
  const safeRedirectTo = getSafeRedirectPath(redirectTo);
  // Prefill from the matproof.com trial links (hero email field, framework pages).
  const defaultEmail =
    sp.email && sp.email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sp.email) ? sp.email : undefined;
  const framework = isFrameworkSlug(sp.framework) ? sp.framework : undefined;

  // Note: mp_ref + mp_auth_attribution cookies are now set in middleware.ts
  // because Next 16 Server Components can't call cookies().set(). The
  // middleware reads ?src=&p=&utm_*=&ref= from the URL and writes the
  // cookies on the response before this page renders.

  // DEV MODE: Mock session to bypass auth
  let session = null;
  let orgId = null;
  
  if (process.env.NEXT_PUBLIC_SKIP_AUTH !== 'true') {
    session = await auth.api.getSession({
      headers: await headers(),
    });
    orgId = session?.session?.activeOrganizationId;

    if (orgId && inviteCode) {
      redirect(`/${locale}/setup`);
    }

    if (orgId && !inviteCode) {
      // Preserve product intent — pentest URL on already-authenticated user
      // should land them straight on the pentest upgrade page, not the
      // compliance dashboard (which would lose the ?product= signal).
      if (sp.product === 'pentest') {
        redirect(`/${locale}/upgrade/${orgId}/pentest`);
      }
      redirect(`/${locale}`);
    }
  }

  const t = await getTranslations('auth');

  const showGoogle = !!(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET);
  const showGithub = !!(env.AUTH_GITHUB_ID && env.AUTH_GITHUB_SECRET);
  const showMicrosoft = !!(env.AUTH_MICROSOFT_CLIENT_ID && env.AUTH_MICROSOFT_CLIENT_SECRET);

  return (
    <div className="flex min-h-dvh flex-col text-foreground">
      <main className="flex flex-1 items-center justify-center p-6">
        <Card className="w-full max-w-lg">
          <CardHeader className="text-center space-y-3 pt-10">
            <Icons.Logo className="h-5 w-5 mx-auto" />
            <CardTitle className="text-2xl tracking-tight text-card-foreground">
              {t('getStarted')}
            </CardTitle>
            <CardDescription className="text-base text-muted-foreground px-4">
              {t('complianceSubtitle')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 pb-6 px-8">
            <LoginForm
              inviteCode={inviteCode}
              redirectTo={safeRedirectTo}
              showGoogle={showGoogle}
              showGithub={showGithub}
              showMicrosoft={showMicrosoft}
              defaultEmail={defaultEmail}
              framework={framework}
            />
          </CardContent>
          <CardFooter className="pb-10">
            <p className="w-full px-6 text-center text-xs text-muted-foreground">
              {t('termsPrefix')}{' '}
              <Link
                href="https://matproof.com/terms"
                className="underline hover:text-primary"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t('termsAndConditions')}
              </Link>{' '}
              {t('and')}{' '}
              <Link
                href="https://matproof.com/privacy"
                className="underline hover:text-primary"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t('privacyPolicy')}
              </Link>
              .
            </p>
          </CardFooter>
        </Card>
      </main>
    </div>
  );
}
