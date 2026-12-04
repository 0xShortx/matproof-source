import { withSentryConfig } from '@sentry/nextjs';
import { withBotId } from 'botid/next/config';
import type { NextConfig } from 'next';
import path from 'path';
import createNextIntlPlugin from 'next-intl/plugin';

import './src/env.mjs';

// Use relative path to i18n config (required for Turbopack)
const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

const isStandalone = process.env.NEXT_OUTPUT_STANDALONE === 'true';

const workspaceRoot = path.join(__dirname, '..', '..');

const config: NextConfig = {
  typescript: {
    ignoreBuildErrors: false,
  },
  // Pen-test finding API-INFO-01: strip `X-Powered-By: Next.js` globally so
  // the framework is not advertised to unauthenticated visitors.
  poweredByHeader: false,
  // Turbopack disabled due to next-intl compatibility issues
  // Using webpack instead
  // turbopack: {
  //   root: workspaceRoot,
  //   rules: {
  //     '*.md': {
  //       loaders: ['raw-loader'],
  //       as: '*.js',
  //     },
  //   },
  // },

  webpack: (config, { isServer }) => {
    // Note: @prisma/nextjs-monorepo-workaround-plugin removed when migrating to
    // Prisma v7 — the new prisma-client output is co-located so the workaround
    // is no longer needed.

    // Enable importing .md files as raw strings during webpack builds
    config.module = config.module || { rules: [] };
    config.module.rules = config.module.rules || [];
    config.module.rules.push({
      test: /\.md$/,
      type: 'asset/source',
    });

    return config;
  },
  // Use S3 bucket for static assets with app-specific path
  assetPrefix:
    process.env.NODE_ENV === 'production' && process.env.STATIC_ASSETS_URL
      ? `${process.env.STATIC_ASSETS_URL}/app`
      : '',
  reactStrictMode: false,
  transpilePackages: [
    '@matproof/db',
    '@matproof/utils',
    '@prisma/client',
    '@matproof/ui',
    '@carbon/icons-react',
    '@matproof/design-system',
  ],
  images: {
    // No remote hosts. The optimizer must never fetch a URL we do not control:
    // a wildcard here let /_next/image fetch and decode any remote file without
    // a login (GHSA-2xp9-vwfh-vxw4, RCE via AVIF decoding). Remote images
    // (S3 signed URLs, integration logos, avatars) render with `unoptimized`.
    remotePatterns: [],
  },

  experimental: {
    serverActions: {
      // NOTE: Attachment uploads may be sent as base64 strings, which increases payload size.
      // Keep this above the user-facing max file size.
      bodySizeLimit: '150mb',
      allowedOrigins:
        process.env.NODE_ENV === 'production'
          ? ([process.env.NEXT_PUBLIC_PORTAL_URL, 'https://app.matproof.com'].filter(
              Boolean,
            ) as string[])
          : undefined,
    },
    authInterrupts: true,
    optimizePackageImports: ['@matproof/db', '@matproof/ui'],
    // Reduce build peak memory
    webpackMemoryOptimizations: true,
  },
  outputFileTracingRoot: workspaceRoot,

  // Reduce memory usage during production build
  productionBrowserSourceMaps: false,
  // swcMinify removed in Next.js 16 - memory optimization handled by webpackMemoryOptimizations above
  ...(isStandalone
    ? {
        output: 'standalone' as const,
      }
    : {}),

  // PostHog proxy for better tracking
  async rewrites() {
    return [
      {
        source: '/ingest/static/:path*',
        destination: 'https://eu-assets.i.posthog.com/static/:path*',
      },
      {
        source: '/ingest/:path*',
        destination: 'https://eu.i.posthog.com/:path*',
      },
      {
        source: '/ingest/decide',
        destination: 'https://eu.i.posthog.com/decide',
      },
    ];
  },

  // Security headers (CORS handled dynamically by Better Auth trustedOrigins)
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-DNS-Prefetch-Control', value: 'on' },
          // 2-year HSTS with subdomain inclusion + preload. Qualifies for the
          // Chrome HSTS preload list: https://hstspreload.org/
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'none'",
          },
        ],
      },
    ];
  },
};

export default withSentryConfig(withNextIntl(withBotId(config)), {
  org: 'matproof',
  // Project slug is `matproof`, not `matproof-app` — verified against
  // sentry.io/api/0/projects/ on 2026-05-06. The wrong slug was the
  // root cause of "Project not found" errors that silently dropped
  // every release+source-map upload from PR #79 through PR #83.
  project: 'matproof',
  // Releases are landing cleanly (https://matproof.sentry.io/releases/);
  // silent the build-side Sentry CLI logs so successful deploys stay
  // tidy. Flip back to false next time we need to debug a Sentry-CLI
  // failure during build.
  silent: true,
  // Auth token (SENTRY_AUTH_TOKEN at build time) lets the Sentry CLI
  // upload source maps. If absent (local dev, forks), the upload silently
  // no-ops and the build still succeeds.
  authToken: process.env.SENTRY_AUTH_TOKEN,
  sourcemaps: {
    disable: false,
    deleteSourcemapsAfterUpload: true,
  },
  // Tag every release with the deploy SHA so errors group by deploy and
  // regressions are easy to attribute. Falls back to undefined locally,
  // which makes Sentry use a content-hash release.
  release: {
    name: process.env.GIT_SHA ?? process.env.GITHUB_SHA,
  },
  webpack: {
    autoInstrumentServerFunctions: true,
    autoInstrumentMiddleware: true,
    treeshake: {
      removeDebugLogging: true,
    },
  },
});
