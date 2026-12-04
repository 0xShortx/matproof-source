import { LoginForm } from '@/app/components/login-form';
import { OtpSignIn } from '@/app/components/otp';
import { auth } from '@/app/lib/auth';
import { env } from '@/env.mjs';
import { Button } from '@matproof/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@matproof/ui/card';
import { Icons } from '@matproof/ui/icons';
import { ArrowRight } from 'lucide-react';
import type { Metadata } from 'next';
import { Link } from '@/i18n/navigation';
import { getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth');
  return {
    title: t('loginTitle'),
  };
}

interface DeviceAuthParams {
  callbackPort: string;
  state: string;
}

function readDeviceAuthParams(
  searchParams: Record<string, string | string[] | undefined>,
): DeviceAuthParams | null {
  if (searchParams.device_auth !== 'true') return null;
  const callbackPort = searchParams.callback_port;
  const state = searchParams.state;
  if (typeof callbackPort !== 'string' || typeof state !== 'string') return null;
  if (!/^\d+$/.test(callbackPort)) return null;
  return { callbackPort, state };
}

async function finalizeDeviceAuth({
  callbackPort,
  state,
}: DeviceAuthParams): Promise<string | null> {
  const apiUrl =
    env.NEXT_PUBLIC_API_URL || 'https://api.matproof.com';
  const headerStore = await headers();
  const cookieHeader = headerStore.get('cookie') ?? '';
  if (!cookieHeader) return null;

  // The API's AuthCodeDto requires callback_port as an int (1-65535) so the
  // minted code is bound to that specific localhost listener. We've already
  // validated callbackPort matches \\d+ in readDeviceAuthParams, so parseInt
  // is safe and the value is in range (any browser-issued port fits in 16 bits).
  const callbackPortInt = parseInt(callbackPort, 10);

  try {
    const res = await fetch(`${apiUrl}/v1/device-agent/auth-code`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        cookie: cookieHeader,
      },
      body: JSON.stringify({ state, callback_port: callbackPortInt }),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      console.error(
        '[device-auth] auth-code mint failed',
        res.status,
        errBody.slice(0, 200),
      );
      return null;
    }
    const data = (await res.json()) as { code?: string };
    if (!data.code) return null;
    const cb = new URL(`http://localhost:${callbackPort}/auth-callback`);
    cb.searchParams.set('code', data.code);
    cb.searchParams.set('state', state);
    return cb.toString();
  } catch (err) {
    console.error('[device-auth] auth-code mint threw', err);
    return null;
  }
}

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function Page({ searchParams }: PageProps) {
  const t = await getTranslations('auth');
  const sp = await searchParams;

  const deviceAuth = readDeviceAuthParams(sp);

  // Device-agent pairing: when the agent opens
  //   {portalUrl}/auth?device_auth=true&callback_port=PORT&state=STATE
  // we need to (a) authenticate the user via the normal flow if needed and
  // (b) once authenticated, mint a one-shot device-auth code and bounce
  // the browser to the agent's localhost callback. The callback is
  // expected by the agent's local HTTP listener (see
  // packages/device-agent/src/main/auth.ts startCallbackServer).
  if (deviceAuth) {
    const session = await auth.api.getSession({ headers: await headers() });
    if (session) {
      const callback = await finalizeDeviceAuth(deviceAuth);
      if (callback) redirect(callback);
      // Falls through to render the login form on failure so the user can
      // retry — better than dead-ending on a transient API error.
    }
  }

  const defaultSignInOptions = (
    <div className="flex flex-col space-y-2">
      <OtpSignIn redirectTo={deviceAuth ? '/auth?' + new URLSearchParams({
        device_auth: 'true',
        callback_port: deviceAuth.callbackPort,
        state: deviceAuth.state,
      }).toString() : undefined} />
    </div>
  );

  const showGoogle = !!(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET);
  const showMicrosoft = !!(env.AUTH_MICROSOFT_CLIENT_ID && env.AUTH_MICROSOFT_CLIENT_SECRET);

  return (
    <div className="flex min-h-dvh flex-col text-foreground">
      <main className="flex flex-1 items-center justify-center p-6">
        <Card className="w-full max-w-lg">
          <CardHeader className="text-center space-y-3 pt-10">
            <Icons.Logo className="h-5 w-5 mx-auto" />
            <CardTitle className="text-2xl tracking-tight text-card-foreground">
              {deviceAuth ? 'Pair your device' : t('employeePortal')}
            </CardTitle>
            <CardDescription className="text-base text-muted-foreground px-4">
              {deviceAuth
                ? 'Sign in to finish pairing the Matproof Device Agent with your account.'
                : t('enterEmail')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 pb-6">
            {defaultSignInOptions}
            <LoginForm showGoogle={showGoogle} showMicrosoft={showMicrosoft} />
          </CardContent>
          <CardFooter className="pb-10">
            <div className="from-primary/10 via-primary/5 to-primary/5 rounded-sm bg-gradient-to-r p-4">
              <h3 className="text-sm font-medium">
                {t('matproofTagline')}
              </h3>
              <p className="text-muted-foreground mt-1 text-xs">
                {t('matproofDescription')}
              </p>
              <Button variant="link" className="mt-2 p-0" asChild>
                <Link
                  href="https://matproof.com"
                  target="_blank"
                  className="hover:underline hover:underline-offset-2"
                >
                  <span className="text-primary mt-2 inline-flex items-center gap-2 text-xs font-medium">
                    {t('learnMore')}
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </Link>
              </Button>
            </div>
          </CardFooter>
        </Card>
      </main>
    </div>
  );
}
