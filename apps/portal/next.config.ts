import path from 'path';
import { withSentryConfig } from '@sentry/nextjs';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import './src/env.mjs';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const isStandalone = process.env.NEXT_OUTPUT_STANDALONE === 'true';

const config: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  transpilePackages: ['@matproof/db'],
  images: {
    // No remote hosts. The optimizer must never fetch a URL we do not control:
    // a wildcard here let /_next/image fetch and decode any remote file without
    // a login (GHSA-2xp9-vwfh-vxw4, RCE via AVIF decoding). Remote images
    // (S3 signed URLs, integration logos, avatars) render with `unoptimized`.
    remotePatterns: [],
  },
  async redirects() {
    return [
      {
        source: '/',
        destination: '/en',
        permanent: false,
      },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: '/:slug',
          has: [{ type: 'host', value: 'trust.matproof.com' }],
          destination: '/en/trust-portal/:slug',
        },
      ],
      afterFiles: [],
      fallback: [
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
      ],
    };
  },
  async headers() {
    return [
      {
        source: '/:path*',
        has: [
          {
            type: 'header',
            key: 'Next-Action',
          },
        ],
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
          {
            key: 'Pragma',
            value: 'no-cache',
          },
          {
            key: 'Expires',
            value: '0',
          },
        ],
      },
    ];
  },
  skipTrailingSlashRedirect: true,
  outputFileTracingRoot: path.join(__dirname, '../../'),
  ...(isStandalone
    ? {
        output: 'standalone' as const,
      }
    : {}),
};

export default withSentryConfig(withNextIntl(config), {
  org: 'matproof',
  project: 'matproof',
  silent: true,
  // SENTRY_AUTH_TOKEN at build time lets the Sentry CLI upload source
  // maps. Absent locally / on forks → upload silently no-ops, build
  // still succeeds.
  authToken: process.env.SENTRY_AUTH_TOKEN,
  sourcemaps: {
    disable: false,
    deleteSourcemapsAfterUpload: true,
  },
  // Tag every release with the deploy SHA so errors group by deploy.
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
