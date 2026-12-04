import '@matproof/ui/globals.css';

import { CookieConsent } from '@/components/cookie-consent';
import { LinkedInInsight } from '@/components/tracking/LinkedInInsight';
import { env } from '@/env.mjs';
import { auth } from '@/utils/auth';
import { cn } from '@matproof/ui/cn';
import { Analytics as DubAnalytics } from '@dub/analytics/react';
import { PostHogProvider } from '@/components/tracking/PostHogProvider';
import { GeistMono } from 'geist/font/mono';
import type { Metadata } from 'next';
import { Sora } from 'next/font/google';
import localFont from 'next/font/local';
import { headers } from 'next/headers';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { Toaster } from 'sonner';
import { Providers } from '../providers';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { routing } from '@/i18n/routing';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

// Brand font, same as matproof.com.
const font = localFont({
  src: [
    { path: '/../../../public/fonts/ABCDiatype-Regular.woff2', weight: '400', style: 'normal' },
    { path: '/../../../public/fonts/ABCDiatype-Medium.woff2', weight: '500 700', style: 'normal' },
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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'metadata' });

  return {
    metadataBase: new URL('https://app.matproof.com'),
    title: t('title', { defaultValue: 'Matproof | Compliance for EU and UK' }),
    description: t('description', { defaultValue: 'Compliance proof for EU and UK teams: SOC 2, ISO 27001, GDPR, DORA and NIS2.' }),
    twitter: {
      title: t('twitter.title', { defaultValue: 'Matproof | Compliance for EU and UK' }),
      description: t('twitter.description', { defaultValue: 'Compliance proof for EU and UK teams: SOC 2, ISO 27001, GDPR, DORA and NIS2.' }),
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
      title: t('og.title', { defaultValue: 'Matproof | Compliance for EU and UK' }),
      description: t('og.description', { defaultValue: 'Compliance proof for EU and UK teams: SOC 2, ISO 27001, GDPR, DORA and NIS2.' }),
      url: 'https://app.matproof.com',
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

  // Validate locale
  if (!routing.locales.includes(locale as any)) {
    notFound();
  }

  // Get messages for the current locale
  const messages = await getMessages();

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  const dubIsEnabled = env.DUB_API_KEY !== undefined;
  const dubReferUrl = env.DUB_REFER_URL;

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        {dubIsEnabled && dubReferUrl && (
          <DubAnalytics
            domainsConfig={{
              refer: dubReferUrl,
            }}
          />
        )}
      </head>
      <body
        className={cn(
          `${GeistMono.variable} ${font.variable} ${sora.variable}`,
          'antialiased',
        )}
      >
        {env.NEXT_PUBLIC_LINKEDIN_PARTNER_ID && (
          <LinkedInInsight partnerId={env.NEXT_PUBLIC_LINKEDIN_PARTNER_ID} />
        )}
        <PostHogProvider>
          <NextIntlClientProvider messages={messages} locale={locale}>
            <NuqsAdapter>
              <Providers session={session}>
                {children}
              </Providers>
            </NuqsAdapter>
            <CookieConsent />
          </NextIntlClientProvider>
        </PostHogProvider>
        <Toaster richColors />
      </body>
    </html>
  );
}
