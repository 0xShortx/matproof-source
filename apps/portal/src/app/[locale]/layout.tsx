export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { auth } from '@/app/lib/auth';
import { env } from '@/env.mjs';
import { initializeServer } from '@matproof/analytics/server';
import { cn } from '@matproof/ui/cn';
import '@matproof/ui/globals.css';
import { GeistMono } from 'geist/font/mono';
import { Sora } from 'next/font/google';
import localFont from 'next/font/local';
import { headers } from 'next/headers';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { Suspense } from 'react';
import { Toaster } from 'sonner';
import { Providers } from '../providers';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { routing } from '@/i18n/routing';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

// Brand font, same as matproof.com.
const font = localFont({
  src: [
    { path: '../../../public/fonts/ABCDiatype-Regular.woff2', weight: '400', style: 'normal' },
    { path: '../../../public/fonts/ABCDiatype-Medium.woff2', weight: '500 700', style: 'normal' },
  ],
  display: 'swap',
  variable: '--font-brand-sans',
});

const sora = Sora({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sora',
  weight: ['400', '600', '700'],
});

export const preferredRegion = ['auto'];

if (env.NEXT_PUBLIC_POSTHOG_KEY && env.NEXT_PUBLIC_POSTHOG_HOST) {
  initializeServer({
    apiKey: env.NEXT_PUBLIC_POSTHOG_KEY,
    apiHost: env.NEXT_PUBLIC_POSTHOG_HOST,
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'metadata' });

  return {
    metadataBase: new URL('https://portal.matproof.com'),
    title: t('title'),
    description: t('description'),
    twitter: {
      title: t('title'),
      description: t('description'),
      images: [
        {
          url: 'https://cdn.matproof.com/opengraph-image.jpg',
          width: 800,
          height: 600,
        },
        {
          url: 'https://cdn.matproof.com/opengraph-image.jpg',
          width: 1800,
          height: 1600,
        },
      ],
    },
    openGraph: {
      title: t('title'),
      description: t('description'),
      url: 'https://portal.matproof.com',
      siteName: 'Matproof',
      images: [
        {
          url: 'https://cdn.matproof.com/opengraph-image.jpg',
          width: 800,
          height: 600,
        },
        {
          url: 'https://cdn.matproof.com/opengraph-image.jpg',
          width: 1800,
          height: 1600,
        },
      ],
      locale: ({ en: 'en_US', de: 'de_DE', fr: 'fr_FR', es: 'es_ES', nl: 'nl_NL', it: 'it_IT' } as Record<string, string>)[locale] ?? 'en_US',
      type: 'website',
    },
  };
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: [
    { media: '(prefers-color-scheme: light)' },
    { media: '(prefers-color-scheme: dark)' },
  ],
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as any)) {
    notFound();
  }

  const messages = await getMessages();

  let session = await auth.api.getSession({
    headers: await headers(),
  });

  // DEV MODE: Create fake session if none exists
  if (!session && (process.env.NEXT_PUBLIC_SKIP_AUTH === 'true')) {
    session = {
      user: {
        id: 'dev-user-001',
        email: 'dev@matproof.com',
        name: 'Developer',
        emailVerified: true,
        image: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      session: {
        id: 'dev-session-001',
        userId: 'dev-user-001',
        token: 'dev-token',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        ipAddress: '127.0.0.1',
        userAgent: 'dev',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    } as any;
  }

  return (
    <html lang={locale} suppressHydrationWarning>
      <body
        className={cn(
          `${GeistMono.variable} ${font.variable} ${sora.variable}`,
          'overscroll-none whitespace-pre-line antialiased',
        )}
      >
        <NextIntlClientProvider messages={messages} locale={locale}>
          <Suspense>
            <NuqsAdapter>
              <Providers session={session}>
                <main>{children}</main>
              </Providers>
            </NuqsAdapter>
          </Suspense>
        </NextIntlClientProvider>
        <Toaster richColors />
      </body>
    </html>
  );
}
